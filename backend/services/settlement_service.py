from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from uuid import UUID

from clickhouse_connect.driver import Client

from ..observability import get_tracer, settlement_duration_histogram, settlements_total
from ..schemas import TxReason
from . import round_insight_service, vote_service

_tracer = get_tracer(__name__)


# ── Settlement ───────────────────────────────────────────────────────

def settle_round(client: Client, round_id: UUID) -> dict:
    start = time.monotonic()
    with _tracer.start_as_current_span("settlement.settle_round") as span:
        span.set_attribute("round_id", str(round_id))
        result = _settle_round_inner(client, round_id, span)
        span.set_attribute("result", result["result"])
        span.set_attribute("total_pool", result["total_pool"])
        span.set_attribute("winners", result["winners"])
        span.set_attribute("losers", result["losers"])
    settlements_total.add(1, {"result": result["result"]})
    settlement_duration_histogram.record(time.monotonic() - start)
    return result


def _settle_round_inner(client, round_id, span) -> dict:
    # 1. Fetch round
    rnd_result = client.query(
        "SELECT * FROM rounds FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    if not rnd_result.result_rows:
        raise ValueError("Round not found")
    rnd_cols = rnd_result.column_names
    rnd = dict(zip(rnd_cols, rnd_result.result_rows[0]))

    if rnd["status"] == "settled":
        raise ValueError("Round is already settled")
    if rnd["status"] == "open":
        raise ValueError("Round is still open — close it first")

    # 2. Determine ground truth from source
    article_result = client.query(
        "SELECT source_id FROM articles FINAL WHERE article_id = {id:UUID}",
        parameters={"id": str(rnd["article_id"])},
    )
    if not article_result.result_rows:
        raise ValueError("Article not found")
    source_id = article_result.result_rows[0][0]

    source_result = client.query(
        "SELECT is_credible FROM sources FINAL WHERE source_id = {id:UUID}",
        parameters={"id": str(source_id)},
    )
    if not source_result.result_rows:
        raise ValueError("Source not found")
    is_credible = bool(source_result.result_rows[0][0])
    result = "credible" if is_credible else "not_credible"

    # 3. Fetch all votes
    votes_result = client.query(
        "SELECT * FROM votes FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    vote_cols = votes_result.column_names

    odds = vote_service.get_round_odds(client, round_id)
    total_pool = int(odds["total_credits"])
    winning_side = int(odds["credible_credits"]) if is_credible else int(odds["not_credible_credits"])

    now = datetime.now(timezone.utc)
    winners = 0
    losers = 0

    # 4. Process each vote
    no_winners = winning_side == 0
    refunds = 0

    for row in votes_result.result_rows:
        vote = dict(zip(vote_cols, row))
        vote_correct = vote["vote_choice"] == result
        stake = int(vote["credits_staked"])

        if no_winners:
            # No one picked the winning side — refund everyone
            payout = stake
        elif vote_correct:
            payout = (stake * total_pool) // winning_side
        else:
            payout = 0

        # Update vote record
        client.insert("votes", [[
            vote["vote_id"], vote["round_id"], vote["article_id"],
            vote["user_id"], vote["vote_choice"], stake,
            payout, 1 if vote_correct else 0,
            vote["voted_at"], now,
        ]], column_names=[
            "vote_id", "round_id", "article_id", "user_id",
            "vote_choice", "credits_staked", "payout_received",
            "is_correct", "voted_at", "updated_at",
        ])

        # Credit transaction + update user balance
        if no_winners:
            _credit_user(client, vote["user_id"], stake, TxReason.REFUND, round_id, now)
            refunds += 1
        elif vote_correct and payout > 0:
            _credit_user(client, vote["user_id"], payout, TxReason.WIN, round_id, now)
            winners += 1
        else:
            _credit_user(client, vote["user_id"], 0, TxReason.LOSE, round_id, now)
            losers += 1

    # 5. Update round to settled
    client.insert("rounds", [[
        round_id, rnd["article_id"], rnd["opens_at"], rnd["closes_at"],
        "settled", result, total_pool,
        int(odds["credible_credits"]), int(odds["not_credible_credits"]),
        now, rnd["created_at"], now,
    ]], column_names=[
        "round_id", "article_id", "opens_at", "closes_at",
        "status", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits",
        "settled_at", "created_at", "updated_at",
    ])

    # 6. Insert analytics record
    client.insert("round_settlements", [[
        round_id, rnd["article_id"], result, total_pool,
        int(odds["credible_credits"]), int(odds["not_credible_credits"]), now,
    ]], column_names=[
        "round_id", "article_id", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits", "settled_at",
    ])

    # 7. Update source stats
    _update_source_stats(client, source_id)

    try:
        round_insight_service.generate_and_store_round_insight(
            client,
            round_id=round_id,
            article_id=rnd["article_id"],
            result=result,
            total_credits_staked=total_pool,
            credible_credits=int(odds["credible_credits"]),
            not_credible_credits=int(odds["not_credible_credits"]),
        )
    except Exception:
        # Insight generation must never block settlement or payouts.
        pass

    return {
        "round_id": str(round_id),
        "result": result,
        "total_pool": total_pool,
        "winners": winners,
        "losers": losers,
        "refunds": refunds,
        "settled_at": now.isoformat(),
    }


def _credit_user(
    client: Client, user_id: UUID, amount: int,
    reason: TxReason, round_id: UUID, now: datetime,
) -> None:
    user_result = client.query(
        "SELECT * FROM users FINAL WHERE user_id = {id:UUID}",
        parameters={"id": str(user_id)},
    )
    if not user_result.result_rows:
        return
    user_cols = user_result.column_names
    user = dict(zip(user_cols, user_result.result_rows[0]))

    new_balance = int(user["credits"]) + amount

    # Update user balance
    client.insert("users", [[
        user_id, user.get("google_sub", ""), user["username"], user["email"],
        user.get("picture_url"), new_balance, user["created_at"], now,
    ]], column_names=[
        "user_id", "google_sub", "username", "email", "picture_url",
        "credits", "created_at", "updated_at",
    ])

    # Insert credit transaction
    client.insert("credit_transactions", [[
        uuid.uuid4(), user_id, amount, new_balance,
        reason.value, round_id, now,
    ]], column_names=[
        "tx_id", "user_id", "amount", "balance_after",
        "reason", "round_id", "created_at",
    ])


def _update_source_stats(client: Client, source_id: UUID) -> None:
    # Count total rounds and correctly voted rounds for this source
    result = client.query(
        "SELECT "
        "  count() AS total, "
        "  countIf(r.result = if(s.is_credible = 1, 'credible', 'not_credible')) AS correct "
        "FROM (SELECT round_id, article_id, result, status FROM rounds FINAL WHERE status = 'settled') AS r "
        "INNER JOIN (SELECT article_id, source_id FROM articles FINAL) AS a ON r.article_id = a.article_id "
        "INNER JOIN (SELECT source_id, is_credible FROM sources FINAL WHERE source_id = {id:UUID}) AS s ON a.source_id = s.source_id",
        parameters={"id": str(source_id)},
    )
    if not result.result_rows:
        return

    total = int(result.result_rows[0][0])
    correct = int(result.result_rows[0][1])
    pct = round(correct / total * 100, 1) if total > 0 else None

    # Fetch current source to preserve fields
    src_result = client.query(
        "SELECT * FROM sources FINAL WHERE source_id = {id:UUID}",
        parameters={"id": str(source_id)},
    )
    if not src_result.result_rows:
        return
    src_cols = src_result.column_names
    src = dict(zip(src_cols, src_result.result_rows[0]))

    now = datetime.now(timezone.utc)
    client.insert("sources", [[
        source_id, src["name"], src["domain"], src["logo_url"],
        src["is_credible"], pct, total, correct,
        src["created_at"], now,
    ]], column_names=[
        "source_id", "name", "domain", "logo_url",
        "is_credible", "community_credibility_pct",
        "total_rounds", "correctly_voted_rounds",
        "created_at", "updated_at",
    ])


def close_round(client: Client, round_id: UUID) -> None:
    """Mark an open round as closed so no more votes are accepted."""
    rnd_result = client.query(
        "SELECT * FROM rounds FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    if not rnd_result.result_rows:
        raise ValueError("Round not found")
    rnd_cols = rnd_result.column_names
    rnd = dict(zip(rnd_cols, rnd_result.result_rows[0]))

    if rnd["status"] != "open":
        return  # already closed or settled

    client.insert("rounds", [[
        round_id, rnd["article_id"], rnd["opens_at"], rnd["closes_at"],
        "closed", None, int(rnd["total_credits_staked"]),
        int(rnd["credible_credits"]), int(rnd["not_credible_credits"]),
        rnd["settled_at"], rnd["created_at"], datetime.now(timezone.utc),
    ]], column_names=[
        "round_id", "article_id", "opens_at", "closes_at",
        "status", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits",
        "settled_at", "created_at", "updated_at",
    ])


# ── Read queries ─────────────────────────────────────────────────────

def get_settled_rounds(client: Client) -> list[dict]:
    result = client.query(
        "SELECT "
        "  r.round_id, r.article_id, r.opens_at, r.closes_at, r.status, r.result, "
        "  ifNull(v.total_credits_staked, 0) AS total_credits_staked, "
        "  ifNull(v.credible_credits, 0) AS credible_credits, "
        "  ifNull(v.not_credible_credits, 0) AS not_credible_credits, "
        "  r.settled_at, r.created_at, r.updated_at "
        "FROM ("
        "  SELECT round_id, article_id, opens_at, closes_at, status, result, settled_at, created_at, updated_at "
        "  FROM rounds FINAL WHERE status = 'settled'"
        ") AS r "
        "LEFT ANY JOIN ("
        "  SELECT round_id, "
        "         sum(credits_staked) AS total_credits_staked, "
        "         sumIf(credits_staked, vote_choice = 'credible') AS credible_credits, "
        "         sumIf(credits_staked, vote_choice = 'not_credible') AS not_credible_credits "
        "  FROM votes FINAL GROUP BY round_id"
        ") AS v ON r.round_id = v.round_id "
        "ORDER BY settled_at DESC"
    )
    columns = result.column_names
    return [
        {k: (str(v) if isinstance(v, uuid.UUID) else v) for k, v in zip(columns, row)}
        for row in result.result_rows
    ]


def get_round_result(client: Client, round_id: UUID) -> dict | None:
    # Round
    rnd_result = client.query(
        "SELECT * FROM rounds FINAL WHERE round_id = {id:UUID} AND status = 'settled'",
        parameters={"id": str(round_id)},
    )
    if not rnd_result.result_rows:
        return None
    rnd_cols = rnd_result.column_names
    rnd = dict(zip(rnd_cols, rnd_result.result_rows[0]))

    # Article
    art_result = client.query(
        "SELECT * FROM articles FINAL WHERE article_id = {id:UUID}",
        parameters={"id": str(rnd["article_id"])},
    )
    art_cols = art_result.column_names
    article = dict(zip(art_cols, art_result.result_rows[0])) if art_result.result_rows else None

    # Source (revealed)
    source = None
    if article:
        src_result = client.query(
            "SELECT * FROM sources FINAL WHERE source_id = {id:UUID}",
            parameters={"id": str(article["source_id"])},
        )
        if src_result.result_rows:
            src_cols = src_result.column_names
            source = dict(zip(src_cols, src_result.result_rows[0]))

    # Vote breakdown
    votes_result = client.query(
        "SELECT vote_choice, credits_staked, payout_received, is_correct, user_id "
        "FROM votes FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    votes = [
        {
            "user_id": str(row[4]),
            "vote_choice": row[0],
            "credits_staked": int(row[1]),
            "payout_received": int(row[2]) if row[2] is not None else 0,
            "is_correct": bool(row[3]) if row[3] is not None else None,
        }
        for row in votes_result.result_rows
    ]

    return {
        "round_id": str(round_id),
        "result": rnd["result"],
        "settled_at": rnd["settled_at"],
        "total_credits_staked": sum(v["credits_staked"] for v in votes),
        "credible_credits": sum(v["credits_staked"] for v in votes if v["vote_choice"] == "credible"),
        "not_credible_credits": sum(v["credits_staked"] for v in votes if v["vote_choice"] == "not_credible"),
        "article": article,
        "source": source,
        "votes": votes,
    }
