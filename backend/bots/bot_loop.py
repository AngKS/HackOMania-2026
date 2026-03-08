"""Async background loop that drives bot participation in TruthStake rounds."""

from __future__ import annotations

import asyncio
import logging
import random
from datetime import datetime, timezone
from uuid import UUID

from .. import clickhouse
from ..services import vote_service
from ..services.article_service import get_article_by_id
from .bot_service import BotUser, ensure_bot_users, execute_bot_reply, execute_bot_vote


def _run_bot_vote_in_thread(bot, round_id, article):
    """Create a dedicated ClickHouse client for this thread, run the vote, then close it."""
    client = clickhouse.get_clickhouse_client()
    try:
        return execute_bot_vote(client, bot, round_id, article)
    finally:
        client.close()


def _run_bot_reply_in_thread(bot, article_id, round_id):
    """Create a dedicated ClickHouse client for this thread, run the reply, then close it."""
    client = clickhouse.get_clickhouse_client()
    try:
        return execute_bot_reply(client, bot, article_id, round_id)
    finally:
        client.close()

logger = logging.getLogger("truthstake.bots.loop")


async def bot_voting_loop(app) -> None:
    """Main bot loop — polls for open rounds and schedules bot votes."""
    print("[BOT LOOP] Waiting 5s for startup to finish...")
    await asyncio.sleep(5)  # let startup finish

    client = app.state.ch_client
    print("[BOT LOOP] Initialising bot users...")
    bot_users = ensure_bot_users(client)
    print(f"[BOT LOOP] ✅ {len(bot_users)} bot agents ready: {[b.profile.name for b in bot_users]}")
    logger.info("Bot agents initialised: %d bots ready", len(bot_users))

    # Track which (user_id, round_id) pairs have been scheduled
    voted_rounds: set[tuple[UUID, UUID]] = set()
    # Track settled round IDs for pruning
    _prune_counter = 0

    while True:
        try:
            open_rounds = vote_service.get_active_rounds(client)
            if open_rounds:
                print(f"[BOT LOOP] Found {len(open_rounds)} open round(s)")

            for rnd in open_rounds:
                article = get_article_by_id(client, rnd.article_id)
                if article is None:
                    print(f"[BOT LOOP] ⚠️  No article found for round {rnd.round_id}, skipping")
                    continue

                # Calculate remaining time
                now = datetime.utcnow()
                closes_at = rnd.closes_at.replace(tzinfo=None) if rnd.closes_at.tzinfo else rnd.closes_at
                remaining = (closes_at - now).total_seconds()
                if remaining < 10:
                    # Too close to closing, skip
                    print(f"[BOT LOOP] ⏰ Round {rnd.round_id} closing in {remaining:.0f}s, too late")
                    continue

                for bot in bot_users:
                    key = (bot.user_id, rnd.round_id)
                    if key in voted_rounds:
                        continue

                    voted_rounds.add(key)

                    # Tiered wave system based on risk_level
                    max_delay = min(remaining - 10, 90)
                    risk = bot.profile.risk_level
                    if risk == "high":
                        # Wave 1 — eager market makers (2–8s)
                        delay = random.uniform(2, min(8, max(3, max_delay)))
                    elif risk == "medium" and bot.profile.participation_rate >= 0.85:
                        # Wave 2 — fast followers (8–30s)
                        delay = random.uniform(8, min(30, max(9, max_delay)))
                    else:
                        # Wave 3 — deliberate bots (25–90s)
                        delay = random.uniform(25, max(26, max_delay))

                    wave = "1-HIGH" if risk == "high" else ("2-MED" if risk == "medium" and bot.profile.participation_rate >= 0.85 else "3-SLOW")
                    print(f"[BOT LOOP] 📋 Scheduled {bot.profile.name} for round {str(rnd.round_id)[:8]}… in {delay:.0f}s (wave {wave})")

                    asyncio.create_task(
                        _delayed_vote(client, bot, rnd.round_id, article, delay, remaining)
                    )
                    logger.debug(
                        "Scheduled %s for round %s in %.0fs (wave %s)",
                        bot.profile.name, rnd.round_id, delay,
                        "1" if risk == "high" else ("2" if risk == "medium" and bot.profile.participation_rate >= 0.85 else "3"),
                    )

            # Periodically prune voted_rounds for settled rounds
            _prune_counter += 1
            if _prune_counter >= 20:  # every ~5 minutes
                _prune_counter = 0
                _prune_settled(client, voted_rounds)

        except Exception as exc:
            print(f"[BOT LOOP] ❌ Loop iteration failed: {exc}")
            logger.error("Bot loop iteration failed", exc_info=True)

        await asyncio.sleep(5)


async def _delayed_vote(client, bot: BotUser, round_id: UUID, article, delay: float, remaining: float = 300) -> None:
    """Wait, then execute a bot vote + comments."""
    print(f"[BOT VOTE] ⏳ {bot.profile.name} waiting {delay:.0f}s before voting on round {str(round_id)[:8]}…")
    await asyncio.sleep(delay)

    print(f"[BOT VOTE] 🎯 {bot.profile.name} executing vote on round {str(round_id)[:8]}…")
    loop = asyncio.get_event_loop()

    # Vote + post top-level comment (dedicated CH client per thread)
    try:
        await loop.run_in_executor(None, _run_bot_vote_in_thread, bot, round_id, article)
        print(f"[BOT VOTE] ✅ {bot.profile.name} finished voting on round {str(round_id)[:8]}…")
    except Exception as exc:
        print(f"[BOT VOTE] ❌ {bot.profile.name} vote failed: {exc}")
        logger.error("Bot vote execution failed for %s", bot.profile.name, exc_info=True)
        return

    time_after_vote = remaining - delay
    if time_after_vote < 15:
        return

    # First reply pass — shortly after voting (5–20s)
    reply_delay_1 = random.uniform(5, min(20, time_after_vote - 5))
    await asyncio.sleep(reply_delay_1)

    try:
        await loop.run_in_executor(None, _run_bot_reply_in_thread, bot, article.article_id, round_id)
    except Exception:
        logger.debug("Bot reply phase 1 failed for %s", bot.profile.name, exc_info=True)

    # Second reply pass — mid-round discussion burst (40–60% through remaining time)
    time_left = time_after_vote - reply_delay_1
    if time_left > 20:
        reply_delay_2 = random.uniform(time_left * 0.4, time_left * 0.6)
        await asyncio.sleep(reply_delay_2)

        try:
            await loop.run_in_executor(None, _run_bot_reply_in_thread, bot, article.article_id, round_id)
        except Exception:
            logger.debug("Bot reply phase 2 failed for %s", bot.profile.name, exc_info=True)


def _prune_settled(client, voted_rounds: set[tuple[UUID, UUID]]) -> None:
    """Remove entries for rounds that are no longer open."""
    if not voted_rounds:
        return

    try:
        settled = client.query(
            "SELECT round_id FROM rounds FINAL WHERE status IN ('closed', 'settled')"
        )
        settled_ids = {row[0] for row in settled.result_rows}
        before = len(voted_rounds)
        voted_rounds -= {(uid, rid) for uid, rid in voted_rounds if rid in settled_ids}
        pruned = before - len(voted_rounds)
        if pruned:
            logger.debug("Pruned %d settled round entries from voted_rounds", pruned)
    except Exception:
        pass
