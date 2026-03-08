from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import AsyncGenerator

from clickhouse_connect.driver import Client

from ..bots.profiles import BOT_PROFILES
from . import actor_service


def _ensure_utc(value: datetime | object) -> datetime:
    """Normalize ClickHouse timestamps to timezone-aware UTC datetimes."""
    if not isinstance(value, datetime):
        return datetime.now(timezone.utc)
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def get_online_count(client: Client) -> dict:
    """Return estimated online user count: recent human activity + active bots."""
    since = (datetime.now(timezone.utc) - timedelta(minutes=5)).strftime(
        "%Y-%m-%d %H:%M:%S.%f"
    )[:-3]

    # Count distinct human users active in last 5 minutes (votes or comments)
    result = client.query(
        "SELECT uniqExact(user_id) FROM ("
        "  SELECT user_id FROM votes FINAL "
        "  WHERE voted_at > {since:DateTime64(3)} "
        "    AND user_id NOT IN (SELECT user_id FROM bots FINAL WHERE is_active = 1)"
        "  UNION ALL"
        "  SELECT user_id FROM comments FINAL "
        "  WHERE created_at > {since:DateTime64(3)} "
        "    AND user_id NOT IN (SELECT user_id FROM bots FINAL WHERE is_active = 1)"
        ")",
        parameters={"since": since},
    )
    recent_humans = int(result.result_rows[0][0]) if result.result_rows else 0

    # Bot agents count — prefer persisted metadata, fall back to static profiles.
    try:
        bot_result = client.query("SELECT count() FROM bots FINAL WHERE is_active = 1")
        agent_count = int(bot_result.result_rows[0][0]) if bot_result.result_rows else 0
    except Exception:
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
            "SELECT v.vote_id, v.article_id, v.round_id, v.user_id, "
            f"       {actor_service.actor_select_sql()}, "
            "       v.vote_choice, v.credits_staked, v.voted_at "
            "FROM ("
            "  SELECT vote_id, article_id, round_id, user_id, vote_choice, credits_staked, voted_at "
            "  FROM votes FINAL WHERE voted_at > {since:DateTime64(3)}"
            ") AS v "
            f"{actor_service.actor_join_sql('v')} "
            "ORDER BY v.voted_at ASC "
            "LIMIT 20",
            parameters={"since": now_str},
        )
        for row in vote_result.result_rows:
            (vote_id, article_id, round_id, user_id, username, bot_profile_key,
             vote_choice, credits_staked, voted_at) = row

            ts = _ensure_utc(voted_at)
            if ts > max_ts:
                max_ts = ts

            data = {
                "type": "vote",
                "vote_id": str(vote_id) if isinstance(vote_id, uuid.UUID) else vote_id,
                "article_id": str(article_id) if isinstance(article_id, uuid.UUID) else article_id,
                "round_id": str(round_id) if isinstance(round_id, uuid.UUID) else round_id,
                "user_id": str(user_id) if isinstance(user_id, uuid.UUID) else user_id,
                "vote_choice": vote_choice,
                "credits_staked": credits_staked,
                "voted_at": ts.isoformat() if isinstance(ts, datetime) else str(ts),
            }
            data.update(actor_service.build_actor_summary(username, bot_profile_key))
            yield {
                "event": "vote",
                "data": json.dumps(data),
            }

        # ── Recent comments ──
        comment_result = client.query(
            "SELECT c.comment_id, c.article_id, c.user_id, "
            f"       {actor_service.actor_select_sql()}, "
            "       c.content, c.created_at "
            "FROM ("
            "  SELECT comment_id, article_id, user_id, content, created_at "
            "  FROM comments FINAL WHERE created_at > {since:DateTime64(3)}"
            ") AS c "
            f"{actor_service.actor_join_sql('c')} "
            "ORDER BY c.created_at ASC "
            "LIMIT 20",
            parameters={"since": now_str},
        )
        for row in comment_result.result_rows:
            (comment_id, article_id, user_id, username, bot_profile_key, content, created_at) = row

            ts = _ensure_utc(created_at)
            if ts > max_ts:
                max_ts = ts

            # Truncate content to 80 chars
            truncated = content[:80] + ("..." if len(content) > 80 else "") if content else ""

            data = {
                "type": "comment",
                "comment_id": str(comment_id) if isinstance(comment_id, uuid.UUID) else comment_id,
                "article_id": str(article_id) if isinstance(article_id, uuid.UUID) else article_id,
                "user_id": str(user_id) if isinstance(user_id, uuid.UUID) else user_id,
                "content": truncated,
                "created_at": ts.isoformat() if isinstance(ts, datetime) else str(ts),
            }
            data.update(actor_service.build_actor_summary(username, bot_profile_key))
            yield {
                "event": "comment",
                "data": json.dumps(data),
            }

        # Advance watermark
        if max_ts > last_checked_at:
            last_checked_at = max_ts

        await asyncio.sleep(interval)
