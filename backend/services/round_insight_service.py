from __future__ import annotations

from collections import Counter
import json
import os
import re
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from clickhouse_connect.driver import Client
from openai import OpenAI

from ..schemas import (
    CredibilityVote,
    RoundInsightContent,
    RoundInsightResponse,
    RoundInsightSignalCard,
    RoundInsightStatus,
)
from . import actor_service, source_service

OPENAI_INSIGHT_MODEL = os.getenv(
    "OPENAI_ROUND_INSIGHT_MODEL",
    os.getenv("OPENAI_TAG_MODEL", "gpt-4o-mini"),
)
PROMPT_VERSION = "round-insight-v1"
MAX_ARTICLE_CHARS = 3000
MAX_COMMENTS = 5
MAX_BACKSOURCES = 5
MAX_TOP_STAKERS = 4
STOPWORDS = {
    "the", "and", "that", "this", "with", "from", "have", "their", "they", "into",
    "because", "about", "would", "there", "what", "when", "where", "which", "while",
    "just", "than", "them", "been", "were", "your", "after", "before", "behind",
    "claims", "claim", "article", "source", "sources", "people", "could", "should",
    "very", "more", "most", "some", "such", "only", "still", "like", "really",
    "news", "credible", "machine", "floods", "weather", "behind", "secret", "government",
}
SKEPTICAL_TERMS = {
    "conspiracy", "debunked", "ridiculous", "false", "lacks", "unsupported", "hoax",
    "unfounded", "fabricated", "pseudoscience", "plot", "no", "without", "wild",
}
SUPPORTIVE_TERMS = {
    "evidence", "verified", "corroborated", "documented", "consistent", "reported",
    "supports", "sourced", "credible", "confirmed", "backed",
}

SYSTEM_PROMPT = """
You write educational media-literacy summaries for settled news-credibility rounds.

Rules:
- Use only the supplied JSON context. Do not invent outside facts, sources, or claims.
- Explain observed signals separately from inference about why the market leaned a certain way.
- Do not present the result as guaranteed truth beyond the provided ground truth.
- Mention when the market majority was weak, split, or wrong if the data shows it.
- Explicitly use the supplied comment themes and stake distribution when they are available.
- Mention how bettor behavior and comment discussion reinforced or diverged from each other.
- Keep the tone educational, concise, and actionable.
- Return valid JSON only with this exact shape:
{
  "snippet": string,
  "majority_explanation": string,
  "outcome_explanation": string,
  "look_out_for": [string, string, string],
  "signal_cards": [
    {
      "label": string,
      "observation": string,
      "takeaway": string
    }
  ]
}
- Use 1 to 3 `look_out_for` items and 1 to 3 `signal_cards`.
""".strip()


def generate_and_store_round_insight(
    client: Client,
    *,
    round_id: UUID,
    article_id: UUID,
    result: str,
    total_credits_staked: int,
    credible_credits: int,
    not_credible_credits: int,
) -> None:
    majority_side = _get_majority_side(credible_credits, not_credible_credits)

    try:
        context = _build_generation_context(
            client,
            round_id=round_id,
            article_id=article_id,
            result=result,
            total_credits_staked=total_credits_staked,
            credible_credits=credible_credits,
            not_credible_credits=not_credible_credits,
            majority_side=majority_side,
        )
        insight = _generate_or_fallback_round_insight(context)
        _persist_round_insight(
            client,
            round_id=round_id,
            article_id=article_id,
            status=RoundInsightStatus.ready,
            majority_side=majority_side,
            content=insight,
            model_name=_resolve_model_name(),
            error_message="",
        )
    except Exception as exc:
        _persist_round_insight(
            client,
            round_id=round_id,
            article_id=article_id,
            status=RoundInsightStatus.unavailable,
            majority_side=majority_side,
            content=None,
            model_name="",
            error_message=str(exc),
        )


def get_round_insight(client: Client, round_id: UUID) -> RoundInsightResponse:
    result = client.query(
        "SELECT status, majority_side, snippet, majority_explanation, outcome_explanation, "
        "look_out_for, signal_cards_json "
        "FROM round_education_insights FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    if not result.result_rows:
        return _build_fallback_response_from_round(client, round_id)

    (
        status,
        majority_side,
        snippet,
        majority_explanation,
        outcome_explanation,
        look_out_for,
        signal_cards_json,
    ) = result.result_rows[0]

    if status != RoundInsightStatus.ready.value or not snippet or not majority_explanation:
        return _build_fallback_response_from_round(client, round_id)

    try:
        signal_cards: list[RoundInsightSignalCard] = []
        if signal_cards_json:
            parsed_cards = json.loads(signal_cards_json)
            signal_cards = [
                RoundInsightSignalCard.model_validate(card)
                for card in parsed_cards
            ]

        return RoundInsightResponse(
            status=RoundInsightStatus(status),
            majority_side=CredibilityVote(majority_side) if majority_side else None,
            snippet=snippet or None,
            majority_explanation=majority_explanation or None,
            outcome_explanation=outcome_explanation or None,
            look_out_for=list(look_out_for or []),
            signal_cards=signal_cards,
        )
    except Exception:
        return _build_fallback_response_from_round(client, round_id)


def _build_generation_context(
    client: Client,
    *,
    round_id: UUID,
    article_id: UUID,
    result: str,
    total_credits_staked: int,
    credible_credits: int,
    not_credible_credits: int,
    majority_side: str | None,
) -> dict[str, Any]:
    article_result = client.query(
        "SELECT article_id, headline, article_text, source_id, source, tags "
        "FROM articles FINAL WHERE article_id = {id:UUID}",
        parameters={"id": str(article_id)},
    )
    if not article_result.result_rows:
        raise ValueError("Article not found for round insight generation")
    article_id_raw, headline, article_text, source_id, source_name, tags = article_result.result_rows[0]

    source_result = client.query(
        "SELECT name, domain, is_credible, community_credibility_pct, total_rounds, correctly_voted_rounds "
        "FROM sources FINAL WHERE source_id = {id:UUID}",
        parameters={"id": str(source_id)},
    )
    if not source_result.result_rows:
        raise ValueError("Source not found for round insight generation")
    (
        resolved_source_name,
        domain,
        is_credible,
        community_credibility_pct,
        total_rounds,
        correctly_voted_rounds,
    ) = source_result.result_rows[0]

    backsources_response = source_service.get_article_backsources(client, article_id)
    backsources = backsources_response["backsources"][:MAX_BACKSOURCES]

    comments_result = client.query(
        "SELECT "
        "  c.comment_id, c.user_id, "
        f"  {actor_service.actor_select_sql()}, "
        "  c.content, c.upvotes, c.created_at "
        "FROM ("
        "  SELECT comment_id, user_id, content, upvotes, created_at "
        "  FROM comments FINAL WHERE article_id = {article_id:UUID}"
        ") AS c "
        f"{actor_service.actor_join_sql('c')} "
        "ORDER BY c.upvotes DESC, c.created_at DESC "
        f"LIMIT {MAX_COMMENTS}",
        parameters={"article_id": str(article_id)},
    )
    comments = _serialize_comments(comments_result.result_rows)

    votes_result = client.query(
        "SELECT "
        "  v.user_id, "
        f"  {actor_service.actor_select_sql()}, "
        "  v.vote_choice, v.credits_staked "
        "FROM ("
        "  SELECT user_id, vote_choice, credits_staked "
        "  FROM votes FINAL WHERE round_id = {round_id:UUID}"
        ") AS v "
        f"{actor_service.actor_join_sql('v')} "
        "ORDER BY v.credits_staked DESC "
        f"LIMIT {MAX_TOP_STAKERS}",
        parameters={"round_id": str(round_id)},
    )
    top_stakers = _serialize_top_stakers(votes_result.result_rows)

    winning_side_credits = credible_credits if result == "credible" else not_credible_credits
    losing_side_credits = total_credits_staked - winning_side_credits
    majority_strength_pct = (
        round(max(credible_credits, not_credible_credits) / total_credits_staked * 100, 1)
        if total_credits_staked > 0
        else 0.0
    )
    majority_share_pct = (
        round(max(credible_credits, not_credible_credits) / total_credits_staked * 100, 1)
        if total_credits_staked > 0
        else 0.0
    )
    comment_themes = _extract_comment_themes(comments)
    comment_lean = _infer_comment_lean(comments)

    return {
        "round": {
            "round_id": str(round_id),
            "result": result,
            "total_credits_staked": total_credits_staked,
            "credible_credits": credible_credits,
            "not_credible_credits": not_credible_credits,
            "majority_side": majority_side,
            "majority_strength_pct": majority_strength_pct,
            "majority_share_pct": majority_share_pct,
            "winning_side_credits": winning_side_credits,
            "losing_side_credits": losing_side_credits,
        },
        "article": {
            "article_id": str(article_id_raw),
            "headline": headline,
            "article_text_excerpt": _truncate_text(str(article_text), MAX_ARTICLE_CHARS),
            "source_name_hint": source_name or resolved_source_name,
            "tags": list(tags or []),
        },
        "source": {
            "name": resolved_source_name,
            "domain": domain,
            "is_credible": bool(is_credible),
            "community_credibility_pct": (
                float(community_credibility_pct)
                if community_credibility_pct is not None
                else None
            ),
            "total_rounds": int(total_rounds),
            "correctly_voted_rounds": int(correctly_voted_rounds),
        },
        "betting": {
            "credible_voters": sum(1 for staker in top_stakers if staker["vote_choice"] == "credible"),
            "not_credible_voters": sum(1 for staker in top_stakers if staker["vote_choice"] == "not_credible"),
            "top_stakers": top_stakers,
            "stake_split_summary": _build_stake_split_summary(
                total_credits_staked=total_credits_staked,
                credible_credits=credible_credits,
                not_credible_credits=not_credible_credits,
                majority_side=majority_side,
            ),
        },
        "backsources": [
            {
                "name": backsource["name"],
                "domain": backsource["domain"],
                "citation": _truncate_text(backsource.get("citation") or "", 180),
                "is_credible": bool(backsource["is_credible"]),
                "community_credibility_pct": backsource["community_credibility_pct"],
            }
            for backsource in backsources
        ],
        "top_comments": comments,
        "comment_summary": {
            "themes": comment_themes,
            "lean": comment_lean,
            "top_lines": [comment["content"] for comment in comments[:3]],
        },
    }


def _generate_round_insight(context: dict[str, Any]) -> RoundInsightContent:
    client = OpenAI()
    response = client.chat.completions.create(
        model=OPENAI_INSIGHT_MODEL,
        temperature=0.2,
        response_format={"type": "json_object"},
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": json.dumps(context, ensure_ascii=True),
            },
        ],
    )
    content = response.choices[0].message.content
    if content is None:
        raise ValueError("LLM returned empty round insight content")
    return RoundInsightContent.model_validate(json.loads(content))


def _generate_or_fallback_round_insight(context: dict[str, Any]) -> RoundInsightContent:
    if not os.getenv("OPENAI_API_KEY"):
        return _build_fallback_round_insight(context)
    try:
        return _generate_round_insight(context)
    except Exception:
        return _build_fallback_round_insight(context)


def _persist_round_insight(
    client: Client,
    *,
    round_id: UUID,
    article_id: UUID,
    status: RoundInsightStatus,
    majority_side: str | None,
    content: RoundInsightContent | None,
    model_name: str,
    error_message: str,
) -> None:
    now = datetime.now(timezone.utc)
    signal_cards_json = "[]"
    snippet = ""
    majority_explanation = ""
    outcome_explanation = ""
    look_out_for: list[str] = []

    if content is not None:
        signal_cards_json = json.dumps(content.signal_cards, default=_json_default)
        snippet = content.snippet
        majority_explanation = content.majority_explanation
        outcome_explanation = content.outcome_explanation
        look_out_for = content.look_out_for

    client.insert(
        "round_education_insights",
        [[
            round_id,
            article_id,
            status.value,
            majority_side or "",
            snippet,
            majority_explanation,
            outcome_explanation,
            look_out_for,
            signal_cards_json,
            model_name,
            PROMPT_VERSION,
            now,
            _truncate_text(error_message, 500),
        ]],
        column_names=[
            "round_id",
            "article_id",
            "status",
            "majority_side",
            "snippet",
            "majority_explanation",
            "outcome_explanation",
            "look_out_for",
            "signal_cards_json",
            "model",
            "prompt_version",
            "generated_at",
            "error_message",
        ],
    )


def _get_majority_side(credible_credits: int, not_credible_credits: int) -> str | None:
    if credible_credits == not_credible_credits:
        return None
    if credible_credits > not_credible_credits:
        return "credible"
    return "not_credible"


def _build_fallback_response_from_round(client: Client, round_id: UUID) -> RoundInsightResponse:
    try:
        round_result = client.query(
            "SELECT article_id, result, total_credits_staked, credible_credits, not_credible_credits "
            "FROM rounds FINAL WHERE round_id = {id:UUID} AND status = 'settled'",
            parameters={"id": str(round_id)},
        )
        if not round_result.result_rows:
            return RoundInsightResponse(status=RoundInsightStatus.unavailable)
        article_id, result, total_credits_staked, credible_credits, not_credible_credits = round_result.result_rows[0]
        context = _build_generation_context(
            client,
            round_id=round_id,
            article_id=article_id,
            result=result,
            total_credits_staked=int(total_credits_staked),
            credible_credits=int(credible_credits),
            not_credible_credits=int(not_credible_credits),
            majority_side=_get_majority_side(int(credible_credits), int(not_credible_credits)),
        )
        fallback = _build_fallback_round_insight(context)
        return RoundInsightResponse(
            status=RoundInsightStatus.ready,
            majority_side=CredibilityVote(context["round"]["majority_side"]) if context["round"]["majority_side"] else None,
            snippet=fallback.snippet,
            majority_explanation=fallback.majority_explanation,
            outcome_explanation=fallback.outcome_explanation,
            look_out_for=fallback.look_out_for,
            signal_cards=fallback.signal_cards,
        )
    except Exception:
        return RoundInsightResponse(status=RoundInsightStatus.unavailable)


def _build_fallback_round_insight(context: dict[str, Any]) -> RoundInsightContent:
    round_data = context["round"]
    source = context["source"]
    comment_summary = context["comment_summary"]
    betting = context["betting"]
    backsources = context["backsources"]

    majority_side = round_data["majority_side"]
    result = round_data["result"]
    majority_label = majority_side.replace("_", " ") if majority_side else "split"
    result_label = result.replace("_", " ")
    majority_correct = majority_side is not None and majority_side == result

    theme_text = ", ".join(comment_summary["themes"][:3]) if comment_summary["themes"] else "credibility cues in the article"
    comment_lean = comment_summary["lean"]
    comment_clause = _build_comment_clause(comment_lean, theme_text, context["top_comments"])
    stake_clause = betting["stake_split_summary"]
    source_clause = _build_source_clause(source, backsources)

    if majority_side is None:
        snippet = (
            f"The market was split, so the best learning signal comes from how comments focused on {theme_text} "
            f"while the article ultimately resolved as {result_label}."
        )
    else:
        snippet = (
            f"Most staked credits leaned {majority_label}, driven by {stake_clause.lower()}. "
            f"Comments centered on {theme_text}, and the round resolved as {result_label}."
        )

    majority_explanation = (
        f"Bettor behavior: {stake_clause}. {comment_clause} "
        f"{source_clause}"
    ).strip()
    outcome_explanation = (
        f"The resolved source was marked {result_label}. "
        f"{'The majority call matched the outcome, which suggests the market read the cues correctly.' if majority_correct else 'The majority did not match the outcome, which is a reminder that strong sentiment and large stakes can still overweight familiar narratives.' if majority_side is not None else 'Because stakes were closely split, the result depends more on evidence quality than crowd confidence.'}"
    )

    look_out_for = _build_look_out_for_items(context)
    signal_cards = _build_signal_cards(context)

    return RoundInsightContent(
        snippet=_truncate_text(snippet, 420),
        majority_explanation=_truncate_text(majority_explanation, 1200),
        outcome_explanation=_truncate_text(outcome_explanation, 1200),
        look_out_for=look_out_for,
        signal_cards=signal_cards,
    )


def _truncate_text(value: str, max_chars: int) -> str:
    stripped = value.strip()
    if len(stripped) <= max_chars:
        return stripped
    return stripped[: max_chars - 1].rstrip() + "…"


def _json_default(value: Any) -> Any:
    if isinstance(value, BaseException):
        return str(value)
    if hasattr(value, "model_dump"):
        return value.model_dump(mode="json")
    raise TypeError(f"Object of type {type(value)!r} is not JSON serializable")


def _serialize_comments(rows: list[tuple[Any, ...]] | list[list[Any]]) -> list[dict[str, Any]]:
    return [
        {
            "comment_id": str(row[0]),
            "user_id": str(row[1]),
            "username": row[2] or "Anonymous",
            "actor_type": "bot" if row[3] else "human",
            "content": _truncate_text(str(row[4]), 220),
            "upvotes": int(row[5]),
            "created_at": row[6].isoformat() if hasattr(row[6], "isoformat") else str(row[6]),
        }
        for row in rows
    ]


def _serialize_top_stakers(rows: list[tuple[Any, ...]] | list[list[Any]]) -> list[dict[str, Any]]:
    return [
        {
            "user_id": str(row[0]),
            "username": row[1] or "Anonymous",
            "actor_type": "bot" if row[2] else "human",
            "vote_choice": row[3],
            "credits_staked": int(row[4]),
        }
        for row in rows
    ]


def _extract_comment_themes(comments: list[dict[str, Any]]) -> list[str]:
    tokens: Counter[str] = Counter()
    for comment in comments:
        for token in re.findall(r"[a-zA-Z]{4,}", comment["content"].lower()):
            if token in STOPWORDS:
                continue
            tokens[token] += 1
    return [token for token, _ in tokens.most_common(3)]


def _infer_comment_lean(comments: list[dict[str, Any]]) -> str | None:
    skeptical = 0
    supportive = 0
    for comment in comments:
        text = comment["content"].lower()
        skeptical += sum(text.count(term) for term in SKEPTICAL_TERMS)
        supportive += sum(text.count(term) for term in SUPPORTIVE_TERMS)
    if skeptical == supportive:
        return None
    return "not_credible" if skeptical > supportive else "credible"


def _build_stake_split_summary(
    *,
    total_credits_staked: int,
    credible_credits: int,
    not_credible_credits: int,
    majority_side: str | None,
) -> str:
    if total_credits_staked <= 0:
        return "no one staked credits, so there was no market consensus"
    credible_pct = round(credible_credits / total_credits_staked * 100)
    not_credible_pct = round(not_credible_credits / total_credits_staked * 100)
    if majority_side is None:
        return f"the pool was almost even at {credible_pct}% credible versus {not_credible_pct}% not credible"
    if majority_side == "credible":
        return f"{credible_pct}% of the pool staked on credible versus {not_credible_pct}% on not credible"
    return f"{not_credible_pct}% of the pool staked on not credible versus {credible_pct}% on credible"


def _build_comment_clause(comment_lean: str | None, theme_text: str, top_comments: list[dict[str, Any]]) -> str:
    if not top_comments:
        return "Comment behavior: there were no notable comments, so the market signal came mostly from the staking pattern."
    if comment_lean == "not_credible":
        return f"Comment behavior: the most visible comments were skeptical and repeatedly focused on {theme_text}."
    if comment_lean == "credible":
        return f"Comment behavior: the top comments generally defended the article and focused on {theme_text}."
    return f"Comment behavior: discussion was mixed, but it repeatedly returned to {theme_text}."


def _build_source_clause(source: dict[str, Any], backsources: list[dict[str, Any]]) -> str:
    credibility_pct = source.get("community_credibility_pct")
    backsource_count = len(backsources)
    source_name = source.get("name") or "the revealed source"
    source_bits = [f"Source context: {source_name} was later revealed as the publisher."]
    if credibility_pct is not None:
        source_bits.append(f"Its community credibility score was {round(float(credibility_pct))}%.")
    if backsource_count == 0:
        source_bits.append("There were no linked back-sources in the round data.")
    else:
        source_bits.append(f"The article referenced {backsource_count} back-source{'s' if backsource_count != 1 else ''}.")
    return " ".join(source_bits)


def _build_look_out_for_items(context: dict[str, Any]) -> list[str]:
    items: list[str] = []
    comment_summary = context["comment_summary"]
    top_comments = context["top_comments"]
    backsources = context["backsources"]
    round_data = context["round"]

    if not backsources:
        items.append("Check whether the article can point to verifiable back-sources instead of asking readers to trust a dramatic claim on its own.")
    if comment_summary["themes"]:
        items.append(
            f"Notice whether discussion keeps circling around {', '.join(comment_summary['themes'][:2])}; repeated themes often reveal what evidence readers think is missing."
        )
    if round_data["majority_side"] is None:
        items.append("A split pool is a cue to slow down and inspect the underlying evidence rather than copying crowd confidence.")
    else:
        items.append("Compare how much money backed each side, not just how loud the comments were, because stake size reveals conviction.")
    if top_comments:
        items.append("Read the highest-upvoted comments for specific factual objections or supporting evidence instead of relying on one-line reactions.")
    return items[:3]


def _build_signal_cards(context: dict[str, Any]) -> list[RoundInsightSignalCard]:
    round_data = context["round"]
    comment_summary = context["comment_summary"]
    source = context["source"]
    cards = [
        RoundInsightSignalCard(
            label="Stake split",
            observation=context["betting"]["stake_split_summary"].capitalize(),
            takeaway="Use the pool split to see where conviction clustered before the reveal.",
        ),
        RoundInsightSignalCard(
            label="Comment themes",
            observation=(
                f"Top comments focused on {', '.join(comment_summary['themes'][:3])}."
                if comment_summary["themes"]
                else "There were few strong comment themes, so discussion offered limited extra signal."
            ),
            takeaway="Repeated themes show what readers are using as credibility shortcuts or red flags.",
        ),
        RoundInsightSignalCard(
            label="Source context",
            observation=(
                f"The revealed source carried a {round(float(source['community_credibility_pct']))}% community credibility score."
                if source.get("community_credibility_pct") is not None
                else "The revealed source had limited prior credibility history in the available data."
            ),
            takeaway=(
                "Source history helps contextualize the result, but it should not replace article-level evidence."
                if round_data["result"]
                else "Use source history as context, not as a substitute for checking the claim itself."
            ),
        ),
    ]
    return cards[:3]


def _resolve_model_name() -> str:
    if os.getenv("OPENAI_API_KEY"):
        return OPENAI_INSIGHT_MODEL
    return "heuristic-fallback"
