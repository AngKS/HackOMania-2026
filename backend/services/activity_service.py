from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import AsyncGenerator

from clickhouse_connect.driver import Client

from ..bots.profiles import BOT_PROFILES


def get_online_count(client: Client) -> dict:
    """Return estimated online user count: recent human activity + active bots."""
    since = (datetime.now(timezone.utc) - timedelta(minutes=5)).strftime(
        "%Y-%m-%d %H:%M:%S.%f"
    )[:-3]

    # Count distinct human users active in last 5 minutes (votes or comments)
    result = client.query(
        "SELECT uniqExact(user_id) FROM ("
        "  SELECT user_id FROM votes FINAL WHERE voted_at > {since:DateTime64(3)}"
        "  UNION ALL"
        "  SELECT user_id FROM comments FINAL WHERE created_at > {since:DateTime64(3)}"
        ")",
        parameters={"since": since},
    )
    recent_humans = int(result.result_rows[0][0]) if result.result_rows else 0

    # Bot agents count — all profiles are always "online"
    agent_count = len(BOT_PROFILES)

    return {
        "online_users": recent_humans + agent_count,
        "human_users": recent_humans,
        "agent_count": agent_count,
    }


async def stream_global_activity(
    client: Client, interval: int = 3
) -> AsyncGenerator[dict, None]:
    """Poll ClickHouse for recent votes and comments, yielding SSE events.

    Tracks ``last_checked_at`` and only returns rows created after it.
    Each poll is capped at 20 rows per table to prevent burst flooding.
    """
    last_checked_at = datetime.now(timezone.utc)

    for _ in range(600):  # 600 × 3s = 30 min max
        now_str = last_checked_at.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
        max_ts = last_checked_at

        # ── Recent votes ──
        vote_result = client.query(
            "SELECT v.vote_id, v.article_id, v.round_id, v.user_id, u.username, "
            "       v.vote_choice, v.credits_staked, v.voted_at "
            "FROM votes AS v FINAL "
            "LEFT JOIN users AS u FINAL ON v.user_id = u.user_id "
            "WHERE v.voted_at > {since:DateTime64(3)} "
            "ORDER BY v.voted_at ASC "
            "LIMIT 20",
            parameters={"since": now_str},
        )
        for row in vote_result.result_rows:
            (vote_id, article_id, round_id, user_id, username,
             vote_choice, credits_staked, voted_at) = row

            ts = voted_at if isinstance(voted_at, datetime) else datetime.now(timezone.utc)
            if ts > max_ts:
                max_ts = ts

            yield {
                "event": "vote",
                "data": json.dumps({
                    "type": "vote",
                    "vote_id": str(vote_id) if isinstance(vote_id, uuid.UUID) else vote_id,
                    "article_id": str(article_id) if isinstance(article_id, uuid.UUID) else article_id,
                    "round_id": str(round_id) if isinstance(round_id, uuid.UUID) else round_id,
                    "user_id": str(user_id) if isinstance(user_id, uuid.UUID) else user_id,
                    "username": username or "",
                    "vote_choice": vote_choice,
                    "credits_staked": credits_staked,
                    "voted_at": ts.isoformat() if isinstance(ts, datetime) else str(ts),
                }),
            }

        # ── Recent comments ──
        comment_result = client.query(
            "SELECT c.comment_id, c.article_id, c.user_id, u.username, "
            "       c.content, c.created_at "
            "FROM comments AS c FINAL "
            "LEFT JOIN users AS u FINAL ON c.user_id = u.user_id "
            "WHERE c.created_at > {since:DateTime64(3)} "
            "ORDER BY c.created_at ASC "
            "LIMIT 20",
            parameters={"since": now_str},
        )
        for row in comment_result.result_rows:
            (comment_id, article_id, user_id, username, content, created_at) = row

            ts = created_at if isinstance(created_at, datetime) else datetime.now(timezone.utc)
            if ts > max_ts:
                max_ts = ts

            # Truncate content to 80 chars
            truncated = content[:80] + ("..." if len(content) > 80 else "") if content else ""

            yield {
                "event": "comment",
                "data": json.dumps({
                    "type": "comment",
                    "comment_id": str(comment_id) if isinstance(comment_id, uuid.UUID) else comment_id,
                    "article_id": str(article_id) if isinstance(article_id, uuid.UUID) else article_id,
                    "user_id": str(user_id) if isinstance(user_id, uuid.UUID) else user_id,
                    "username": username or "",
                    "content": truncated,
                    "created_at": ts.isoformat() if isinstance(ts, datetime) else str(ts),
                }),
            }

        # Advance watermark
        if max_ts > last_checked_at:
            last_checked_at = max_ts

        await asyncio.sleep(interval)
