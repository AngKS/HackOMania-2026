"""LLM-based article evaluation and comment generation for bot agents."""

from __future__ import annotations

import json
import logging

from .llm_client import get_llm_client
from .profiles import BotProfile

logger = logging.getLogger("truthstake.bots.reasoning")

_VOTE_SYSTEM = """\
You are evaluating a news article for credibility. {persona}

{comment_influence_instruction}

Respond ONLY with a JSON object (no markdown fences) containing:
- "vote_choice": "credible" or "not_credible"
- "confidence": a float between 0.0 and 1.0 representing how confident you are
- "reasoning": a brief explanation (1-2 sentences) of your decision. \
If community comments influenced your thinking, mention what swayed you.
- "comment": a short comment (1-3 sentences) you would post about this article, \
written in a {comment_style} style. Write as a human commenter, not an AI. \
You may reference or respond to points raised in the community discussion."""

_REPLY_SYSTEM = """\
You are a commenter on a news credibility platform. {persona}

You are reading another user's comment and deciding whether to reply.
Your comment style is: {comment_style}.

If you have something meaningful to add (agree, disagree, or build on their point), \
respond with ONLY a JSON object:
{{"reply": "your reply text (1-2 sentences)"}}

If you have nothing useful to add, respond with:
{{"reply": null}}"""


def _build_comment_influence(
    existing_comments: list[dict],
    profile: BotProfile,
) -> tuple[str, str]:
    """Build the comment influence instruction and formatted comment text.

    Returns (system_instruction, user_comment_block).
    """
    if not existing_comments:
        return (
            "No community comments are available yet — base your decision solely on the article.",
            "",
        )

    susceptibility = profile.comment_susceptibility

    # Pick up to 10 most relevant comments (prefer upvoted / recent)
    sorted_comments = sorted(
        existing_comments,
        key=lambda c: (c.get("upvotes", 0), c.get("created_at", "")),
        reverse=True,
    )[:10]

    formatted = []
    for c in sorted_comments:
        username = c.get("username", "Anonymous")
        content = c.get("content", "")
        upvotes = c.get("upvotes", 0)
        upvote_str = f" [+{upvotes}]" if upvotes > 0 else ""
        formatted.append(f"- {username}{upvote_str}: {content}")
    comment_block = "\n".join(formatted)

    # Tailor the instruction based on susceptibility
    if susceptibility >= 0.7:
        instruction = (
            "Other users have commented on this article (shown below). "
            "You value community wisdom highly — their insights, especially "
            "well-upvoted ones, significantly shape your thinking. If the "
            "majority of commenters lean one way, you tend to agree unless "
            "the evidence is overwhelming. Weigh their arguments heavily "
            "in your decision."
        )
    elif susceptibility >= 0.4:
        instruction = (
            "Other users have commented on this article (shown below). "
            "Consider their perspectives as additional data points alongside "
            "the article itself. Well-reasoned comments and those with many "
            "upvotes should carry more weight. Let them inform — but not "
            "override — your own analysis."
        )
    else:
        instruction = (
            "Other users have commented on this article (shown below). "
            "You may glance at their opinions for context, but you primarily "
            "trust your own analysis. Only a very compelling, well-evidenced "
            "comment would shift your position."
        )

    user_section = f"\n\nCommunity Discussion:\n{comment_block}"
    return instruction, user_section


def reason_about_article(
    headline: str,
    article_text: str,
    profile: BotProfile,
    existing_comments: list[dict] | None = None,
) -> dict | None:
    """Ask the LLM to evaluate an article and generate a vote decision + comment.

    When ``existing_comments`` is provided, they are included in the prompt
    and the bot's ``comment_susceptibility`` controls how much weight the
    LLM gives to community sentiment.

    Returns ``{"vote_choice", "confidence", "reasoning", "comment"}`` or
    ``None`` on failure (bot skips this round).
    """
    try:
        client = get_llm_client(profile.llm_provider)
    except Exception:
        logger.warning("LLM client unavailable for %s (%s)", profile.name, profile.llm_provider)
        return None

    comment_instruction, comment_section = _build_comment_influence(
        existing_comments or [], profile,
    )

    truncated = article_text[:2000]
    system = _VOTE_SYSTEM.format(
        persona=profile.persona,
        comment_style=profile.comment_style,
        comment_influence_instruction=comment_instruction,
    )
    user_msg = f"Headline: {headline}\n\nArticle:\n{truncated}{comment_section}"

    try:
        resp = client.chat.completions.create(
            model=profile.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user_msg},
            ],
            temperature=0.7,
            max_tokens=300,
        )
        raw = resp.choices[0].message.content.strip()
        # Strip markdown fences if present
        if raw.startswith("```"):
            raw = raw.split("\n", 1)[1] if "\n" in raw else raw[3:]
            if raw.endswith("```"):
                raw = raw[:-3]
            raw = raw.strip()

        data = json.loads(raw)

        vote = data.get("vote_choice", "").lower()
        if vote not in ("credible", "not_credible"):
            logger.warning("Invalid vote_choice from %s: %s", profile.name, vote)
            return None

        confidence = max(0.0, min(1.0, float(data.get("confidence", 0.5))))
        return {
            "vote_choice": vote,
            "confidence": confidence,
            "reasoning": str(data.get("reasoning", "")),
            "comment": str(data.get("comment", "")),
        }
    except Exception:
        logger.warning("LLM reasoning failed for %s", profile.name, exc_info=True)
        return None


def generate_reply(
    existing_comment: str,
    profile: BotProfile,
) -> str | None:
    """Generate a reply to an existing comment, or None if the bot declines."""
    try:
        client = get_llm_client(profile.llm_provider)
    except Exception:
        return None

    system = _REPLY_SYSTEM.format(persona=profile.persona, comment_style=profile.comment_style)

    try:
        resp = client.chat.completions.create(
            model=profile.model,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": f"Comment to reply to:\n{existing_comment}"},
            ],
            temperature=0.8,
            max_tokens=150,
        )
        raw = resp.choices[0].message.content.strip()
        if raw.startswith("```"):
            raw = raw.split("\n", 1)[1] if "\n" in raw else raw[3:]
            if raw.endswith("```"):
                raw = raw[:-3]
            raw = raw.strip()

        data = json.loads(raw)
        reply = data.get("reply")
        if reply and isinstance(reply, str) and len(reply.strip()) > 0:
            return reply.strip()
        return None
    except Exception:
        logger.debug("Reply generation failed for %s", profile.name, exc_info=True)
        return None
