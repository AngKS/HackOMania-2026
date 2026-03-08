from __future__ import annotations

import asyncio
import json
import os
import threading
import uuid
from datetime import datetime, timedelta, timezone
from uuid import UUID

from clickhouse_connect.driver import Client

from ..observability import get_tracer, vote_stake_histogram, votes_placed_total
from ..schemas import Round, TxReason, Vote

_tracer = get_tracer(__name__)

ROUND_DURATION_MINUTES = int(os.getenv("ROUND_DURATION_MINUTES", "180"))

# Per-(user, round) lock to prevent duplicate votes and stale balance reads
_vote_locks: dict[tuple, threading.Lock] = {}
_vote_locks_guard = threading.Lock()


# ── Round queries ────────────────────────────────────────────────────

def get_active_round(client: Client) -> Round | None:
    result = client.query(
        "SELECT * FROM rounds FINAL WHERE status = 'open' LIMIT 1"
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    return Round(**dict(zip(columns, result.result_rows[0])))


def get_active_rounds(client: Client) -> list[Round]:
    """Return all currently open rounds."""
    result = client.query(
        "SELECT * FROM rounds FINAL WHERE status = 'open' ORDER BY opens_at DESC"
    )
    if not result.result_rows:
        return []
    columns = result.column_names
    return [Round(**dict(zip(columns, row))) for row in result.result_rows]


def get_round_by_id(client: Client, round_id: UUID) -> Round | None:
    result = client.query(
        "SELECT * FROM rounds FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    return Round(**dict(zip(columns, result.result_rows[0])))


def get_round_odds(client: Client, round_id: UUID) -> dict:
    result = client.query(
        "SELECT vote_choice, sum(total_votes), sum(total_credits) "
        "FROM mv_round_vote_stats_store "
        "WHERE round_id = {id:UUID} "
        "GROUP BY vote_choice",
        parameters={"id": str(round_id)},
    )
    credible_votes = 0
    not_credible_votes = 0
    credible_credits = 0
    not_credible_credits = 0
    for row in result.result_rows:
        if row[0] == "credible":
            credible_votes = int(row[1])
            credible_credits = int(row[2])
        elif row[0] == "not_credible":
            not_credible_votes = int(row[1])
            not_credible_credits = int(row[2])

    total_credits = credible_credits + not_credible_credits
    total_votes = credible_votes + not_credible_votes
    credible_pct = round(credible_credits / total_credits * 100, 1) if total_credits > 0 else 50.0
    not_credible_pct = round(100 - credible_pct, 1) if total_credits > 0 else 50.0

    return {
        "credible_votes": credible_votes,
        "not_credible_votes": not_credible_votes,
        "credible_credits": credible_credits,
        "not_credible_credits": not_credible_credits,
        "total_credits": total_credits,
        "total_votes": total_votes,
        "credible_pct": credible_pct,
        "not_credible_pct": not_credible_pct,
    }


def create_round(client: Client, article_id: UUID, duration_minutes: int | None = None) -> dict:
    now = datetime.now(timezone.utc)
    round_id = uuid.uuid4()
    closes_at = now + timedelta(minutes=duration_minutes or ROUND_DURATION_MINUTES)

    client.insert("rounds", [[
        round_id, article_id, now, closes_at,
        "open", None, 0, 0, 0, None, now, now,
    ]], column_names=[
        "round_id", "article_id", "opens_at", "closes_at",
        "status", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits",
        "settled_at", "created_at", "updated_at",
    ])

    return {
        "round_id": str(round_id),
        "article_id": str(article_id),
        "opens_at": now.isoformat(),
        "closes_at": closes_at.isoformat(),
        "duration_minutes": ROUND_DURATION_MINUTES,
    }


# ── Vote queries ─────────────────────────────────────────────────────

def get_user_vote(client: Client, user_id: UUID, round_id: UUID) -> Vote | None:
    result = client.query(
        "SELECT * FROM votes FINAL "
        "WHERE user_id = {uid:UUID} AND round_id = {rid:UUID}",
        parameters={"uid": str(user_id), "rid": str(round_id)},
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    return Vote(**dict(zip(columns, result.result_rows[0])))


def get_votes_for_round(client: Client, round_id: UUID) -> list[Vote]:
    result = client.query(
        "SELECT * FROM votes FINAL WHERE round_id = {id:UUID} ORDER BY voted_at ASC",
        parameters={"id": str(round_id)},
    )
    columns = result.column_names
    return [Vote(**dict(zip(columns, row))) for row in result.result_rows]


# ── Place vote (core staking flow) ──────────────────────────────────

def _get_vote_lock(user_id: UUID, round_id: UUID) -> threading.Lock:
    key = (user_id, round_id)
    with _vote_locks_guard:
        if key not in _vote_locks:
            _vote_locks[key] = threading.Lock()
        return _vote_locks[key]


def place_vote(
    client: Client,
    user_id: UUID,
    round_id: UUID,
    vote_choice: str,
    credits_staked: int,
) -> dict:
    lock = _get_vote_lock(user_id, round_id)
    with lock:
        with _tracer.start_as_current_span("voting.place_vote") as span:
            span.set_attribute("user_id", str(user_id))
            span.set_attribute("round_id", str(round_id))
            span.set_attribute("vote_choice", vote_choice)
            span.set_attribute("credits_staked", credits_staked)
            result = _place_vote_inner(client, user_id, round_id, vote_choice, credits_staked)
    votes_placed_total.add(1, {"vote_choice": vote_choice})
    vote_stake_histogram.record(credits_staked)
    return result


def _place_vote_inner(
    client: Client,
    user_id: UUID,
    round_id: UUID,
    vote_choice: str,
    credits_staked: int,
) -> dict:
    if credits_staked <= 0:
        raise ValueError("credits_staked must be greater than 0")

    if vote_choice not in ("credible", "not_credible"):
        raise ValueError("vote_choice must be 'credible' or 'not_credible'")

    # 1. Validate round exists and is open
    rnd = get_round_by_id(client, round_id)
    if rnd is None:
        raise ValueError("Round not found")
    if rnd.status.value != "open":
        raise ValueError("Round is not open for voting")

    # 2. Check user hasn't already voted
    existing = get_user_vote(client, user_id, round_id)
    if existing is not None:
        raise ValueError("User has already voted in this round")

    # 3. Fetch user and validate balance
    user_result = client.query(
        "SELECT * FROM users FINAL WHERE user_id = {id:UUID}",
        parameters={"id": str(user_id)},
    )
    if not user_result.result_rows:
        raise ValueError("User not found")
    user_cols = user_result.column_names
    user_data = dict(zip(user_cols, user_result.result_rows[0]))
    current_credits = int(user_data["credits"])
    if current_credits < credits_staked:
        raise ValueError("Insufficient credits")

    now = datetime.now(timezone.utc)
    vote_id = uuid.uuid4()
    tx_id = uuid.uuid4()
    new_balance = current_credits - credits_staked

    # 4. Insert vote
    client.insert("votes", [[
        vote_id,
        round_id,
        rnd.article_id,
        user_id,
        vote_choice,
        credits_staked,
        None,  # payout_received
        None,  # is_correct
        now,
        now,   # updated_at
    ]], column_names=[
        "vote_id", "round_id", "article_id", "user_id",
        "vote_choice", "credits_staked", "payout_received",
        "is_correct", "voted_at", "updated_at",
    ])

    # 5. Insert vote_logs (analytics)
    client.insert("vote_logs", [[
        vote_id, round_id, rnd.article_id, user_id,
        vote_choice, credits_staked, now,
    ]], column_names=[
        "vote_id", "round_id", "article_id", "user_id",
        "vote_choice", "credits_staked", "voted_at",
    ])

    # 6. Deduct credits — update user + insert credit_transaction
    client.insert("users", [[
        user_id,
        user_data.get("google_sub", ""),
        user_data["username"],
        user_data["email"],
        user_data.get("picture_url"),
        new_balance,
        user_data["created_at"],
        now,
    ]], column_names=[
        "user_id", "google_sub", "username", "email", "picture_url",
        "credits", "created_at", "updated_at",
    ])

    client.insert("credit_transactions", [[
        tx_id, user_id, -credits_staked, new_balance,
        TxReason.STAKE.value, round_id, now,
    ]], column_names=[
        "tx_id", "user_id", "amount", "balance_after",
        "reason", "round_id", "created_at",
    ])

    # 7. Update round totals
    new_total = rnd.total_credits_staked + credits_staked
    new_credible = rnd.credible_credits + (credits_staked if vote_choice == "credible" else 0)
    new_not_credible = rnd.not_credible_credits + (credits_staked if vote_choice == "not_credible" else 0)

    client.insert("rounds", [[
        round_id, rnd.article_id, rnd.opens_at, rnd.closes_at,
        rnd.status.value, rnd.result.value if rnd.result else None,
        new_total, new_credible, new_not_credible,
        rnd.settled_at, rnd.created_at, now,
    ]], column_names=[
        "round_id", "article_id", "opens_at", "closes_at",
        "status", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits",
        "settled_at", "created_at", "updated_at",
    ])

    return {
        "vote_id": str(vote_id),
        "round_id": str(round_id),
        "user_id": str(user_id),
        "vote_choice": vote_choice,
        "credits_staked": credits_staked,
        "balance_after": new_balance,
    }


# ── SSE streaming ───────────────────────────────────────────────────

async def stream_round_updates(client: Client, round_id: UUID, interval: int = 3):
    last_state = None
    while True:
        odds = get_round_odds(client, round_id)
        current = (odds["credible_votes"], odds["not_credible_votes"], odds["total_credits"])
        if current != last_state:
            last_state = current
            yield json.dumps({"round_id": str(round_id), **odds})
        await asyncio.sleep(interval)
