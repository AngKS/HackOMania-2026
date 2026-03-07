from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from uuid import UUID

from clickhouse_connect.driver import Client

from ..schemas import Round
from . import settlement_service, vote_service


def force_close_round(client: Client, round_id: UUID) -> dict:
    """Force-close an open round immediately, regardless of closes_at."""
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise ValueError("Round not found")
    if rnd.status.value != "open":
        raise ValueError(f"Round is not open (status={rnd.status.value})")

    settlement_service.close_round(client, round_id)

    return {
        "round_id": str(round_id),
        "status": "closed",
        "closed_at": datetime.now(timezone.utc).isoformat(),
    }


def update_round_duration(
    client: Client,
    round_id: UUID,
    new_closes_at: datetime | None = None,
    extend_minutes: int | None = None,
) -> dict:
    """Modify closes_at of an open round."""
    rnd_result = client.query(
        "SELECT * FROM rounds FINAL WHERE round_id = {id:UUID}",
        parameters={"id": str(round_id)},
    )
    if not rnd_result.result_rows:
        raise ValueError("Round not found")
    cols = rnd_result.column_names
    rnd = dict(zip(cols, rnd_result.result_rows[0]))

    if rnd["status"] != "open":
        raise ValueError(f"Round is not open (status={rnd['status']})")

    old_closes_at = rnd["closes_at"]

    if new_closes_at is not None:
        updated_closes_at = new_closes_at
    elif extend_minutes is not None:
        updated_closes_at = old_closes_at + timedelta(minutes=extend_minutes)
    else:
        raise ValueError("Provide new_closes_at or extend_minutes")

    now = datetime.now(timezone.utc)

    client.insert("rounds", [[
        round_id, rnd["article_id"], rnd["opens_at"], updated_closes_at,
        "open", None, int(rnd["total_credits_staked"]),
        int(rnd["credible_credits"]), int(rnd["not_credible_credits"]),
        rnd["settled_at"], rnd["created_at"], now,
    ]], column_names=[
        "round_id", "article_id", "opens_at", "closes_at",
        "status", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits",
        "settled_at", "created_at", "updated_at",
    ])

    return {
        "round_id": str(round_id),
        "old_closes_at": old_closes_at.isoformat() if hasattr(old_closes_at, "isoformat") else str(old_closes_at),
        "new_closes_at": updated_closes_at.isoformat() if hasattr(updated_closes_at, "isoformat") else str(updated_closes_at),
    }


def get_current_round_overview(client: Client) -> dict | None:
    """Get the active round with full context for admin dashboard."""
    rnd = vote_service.get_active_round(client)
    if rnd is None:
        return None

    odds = vote_service.get_round_odds(client, rnd.round_id)

    # Fetch article headline
    art_result = client.query(
        "SELECT headline FROM articles FINAL WHERE article_id = {id:UUID}",
        parameters={"id": str(rnd.article_id)},
    )
    headline = art_result.result_rows[0][0] if art_result.result_rows else None

    now = datetime.now(timezone.utc)
    remaining = (rnd.closes_at - now).total_seconds()

    return {
        "round": rnd.model_dump(mode="json"),
        "odds": odds,
        "article_headline": headline,
        "time_remaining_seconds": max(remaining, 0),
    }


def get_all_rounds(client: Client, limit: int = 50, offset: int = 0) -> list[dict]:
    """List all rounds ordered by created_at DESC, with vote counts."""
    result = client.query(
        "SELECT r.round_id, r.article_id, r.status, r.result, "
        "r.total_credits_staked, r.credible_credits, r.not_credible_credits, "
        "r.opens_at, r.closes_at, r.settled_at, "
        "count(v.vote_id) AS vote_count "
        "FROM rounds FINAL AS r "
        "LEFT JOIN votes FINAL AS v ON r.round_id = v.round_id "
        "GROUP BY r.round_id, r.article_id, r.status, r.result, "
        "r.total_credits_staked, r.credible_credits, r.not_credible_credits, "
        "r.opens_at, r.closes_at, r.settled_at "
        "ORDER BY r.opens_at DESC "
        "LIMIT {lim:UInt32} OFFSET {off:UInt32}",
        parameters={"lim": limit, "off": offset},
    )
    return [
        {
            "round_id": str(row[0]),
            "article_id": str(row[1]),
            "status": row[2],
            "result": row[3],
            "total_credits_staked": int(row[4]),
            "credible_credits": int(row[5]),
            "not_credible_credits": int(row[6]),
            "opens_at": row[7].isoformat() if hasattr(row[7], "isoformat") else str(row[7]),
            "closes_at": row[8].isoformat() if hasattr(row[8], "isoformat") else str(row[8]),
            "settled_at": row[9].isoformat() if row[9] and hasattr(row[9], "isoformat") else row[9],
            "vote_count": int(row[10]),
        }
        for row in result.result_rows
    ]
