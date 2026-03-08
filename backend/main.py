import asyncio
import logging
import os
import random
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import clickhouse
from .observability import get_tracer, init_telemetry, shutdown_telemetry
from .routers import activity, admin, analytics, articles, auth, comments, settlement, sources, summary, users, votes
from .services import settlement_service, vote_service

logger = logging.getLogger("truthstake")
_tracer = get_tracer(__name__)

ROUND_INTERVAL_SECONDS = int(os.getenv("ROUND_INTERVAL_SECONDS", "10"))
MAX_CONCURRENT_ROUNDS = int(os.getenv("MAX_CONCURRENT_ROUNDS", "30"))


def _env_flag(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


async def _auto_close_and_settle(app: FastAPI):
    """Background task: two-phase round lifecycle.

    Phase 1 — close expired open rounds (no more votes accepted).
    Phase 2 — settle rounds that have been closed for at least 5 seconds
              (grace period for in-flight votes to land).
    """
    GRACE_SECONDS = 5
    while True:
        try:
            client = app.state.ch_client
            now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]

            with _tracer.start_as_current_span("auto_close_rounds.check"):
                # Phase 1: close expired open rounds
                open_result = client.query(
                    "SELECT round_id FROM rounds FINAL "
                    "WHERE status = 'open' AND closes_at <= {now:DateTime64(3)}",
                    parameters={"now": now_str},
                )
                for row in open_result.result_rows:
                    round_id = row[0]
                    try:
                        settlement_service.close_round(client, round_id)
                        logger.info(
                            "Round auto-closed",
                            extra={"round_id": str(round_id)},
                        )
                    except ValueError as e:
                        logger.warning(
                            "Auto-close skipped",
                            extra={"round_id": str(round_id), "reason": str(e)},
                        )

                # Phase 2: settle rounds closed for > GRACE_SECONDS
                grace_str = (
                    datetime.now(timezone.utc)
                    - timedelta(seconds=GRACE_SECONDS)
                ).strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
                closed_result = client.query(
                    "SELECT round_id FROM rounds FINAL "
                    "WHERE status = 'closed' AND updated_at <= {cutoff:DateTime64(3)}",
                    parameters={"cutoff": grace_str},
                )
                for row in closed_result.result_rows:
                    round_id = row[0]
                    try:
                        settlement_service.settle_round(client, round_id)
                        logger.info(
                            "Round auto-settled",
                            extra={"round_id": str(round_id)},
                        )
                    except ValueError as e:
                        logger.warning(
                            "Auto-settle skipped",
                            extra={"round_id": str(round_id), "reason": str(e)},
                        )
        except Exception:
            logger.error("Auto-close check failed", exc_info=True)
        await asyncio.sleep(10)


async def _auto_create_rounds(app: FastAPI):
    """Background task: keep rounds running continuously.

    Every ROUND_INTERVAL_SECONDS, check if we have fewer than MAX_CONCURRENT_ROUNDS
    open rounds. If so, pick random articles that don't have open rounds and
    top the active staking list back up to the configured target.
    """
    await asyncio.sleep(8)  # let startup + bot init finish
    print(f"[ROUND SCHEDULER] Started — creating up to {MAX_CONCURRENT_ROUNDS} concurrent rounds, checking every {ROUND_INTERVAL_SECONDS}s")

    while True:
        try:
            client = app.state.ch_client

            # Count current open rounds
            open_rounds = vote_service.get_active_rounds(client)
            open_count = len(open_rounds)

            if open_count < MAX_CONCURRENT_ROUNDS:
                slots = MAX_CONCURRENT_ROUNDS - open_count

                # Get article IDs that already have an open round
                open_article_ids = {str(r.article_id) for r in open_rounds}

                # Get all articles
                from .services.article_service import get_all_articles
                all_articles = get_all_articles(client)

                # Filter to articles without an open round
                candidates = [
                    a for a in all_articles
                    if str(a.article_id) not in open_article_ids
                ]

                if candidates:
                    # Pick random articles for new rounds
                    picks = random.sample(candidates, min(slots, len(candidates)))
                    for article in picks:
                        result = vote_service.create_round(client, article.article_id)
                        print(
                            f"[ROUND SCHEDULER] ✅ Created round {result['round_id'][:8]}… "
                            f"for \"{article.headline[:50]}…\" "
                            f"(closes at {result['closes_at']})"
                        )
                else:
                    print("[ROUND SCHEDULER] ⚠️  No available articles for new rounds")
            else:
                # Log which rounds are open
                ids = ", ".join(str(r.round_id)[:8] + "…" for r in open_rounds)
                print(f"[ROUND SCHEDULER] {open_count}/{MAX_CONCURRENT_ROUNDS} rounds open ({ids}), waiting…")

        except Exception as exc:
            print(f"[ROUND SCHEDULER] ❌ Error: {exc}")
            logger.error("Auto-create rounds failed", exc_info=True)

        await asyncio.sleep(ROUND_INTERVAL_SECONDS)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_telemetry(app)

    try:
        raw_client = clickhouse.get_clickhouse_client()
        clickhouse.setup_clickhouse_tables(raw_client)
        from .bots.bot_service import backfill_bot_metadata

        backfill_bot_metadata(raw_client)
        app.state.ch_client = raw_client
        logger.info("Connected to ClickHouse — all tables created.")
    except Exception:
        logger.error("Failed to connect to ClickHouse", exc_info=True)

    settle_task = None
    if _env_flag("ENABLE_AUTO_SETTLEMENT", True):
        settle_task = asyncio.create_task(_auto_close_and_settle(app))
        logger.info("Auto-settlement enabled.")
    else:
        logger.info("Auto-settlement disabled.")

    round_task = None
    if _env_flag("ENABLE_ROUND_SCHEDULER", True):
        round_task = asyncio.create_task(_auto_create_rounds(app))
        logger.info("Round scheduler enabled.")
    else:
        logger.info("Round scheduler disabled.")

    bot_task = None
    if _env_flag("ENABLE_BOT_AGENTS", False):
        from .bots.bot_loop import bot_voting_loop

        bot_task = asyncio.create_task(bot_voting_loop(app))
        logger.info("Bot agents enabled — background loop started.")
    else:
        logger.info("Bot agents disabled.")

    yield

    if settle_task is not None:
        settle_task.cancel()
    if round_task is not None:
        round_task.cancel()
    if bot_task is not None:
        bot_task.cancel()
        from .bots.tracing import flush_langfuse
        flush_langfuse()
    shutdown_telemetry()
    if hasattr(app.state, "ch_client"):
        app.state.ch_client.close()
        logger.info("ClickHouse connection closed.")


app = FastAPI(title="Truth Exchange API", lifespan=lifespan)

_cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(activity.router)
app.include_router(admin.router)
app.include_router(auth.router)
app.include_router(articles.router)
app.include_router(analytics.router)
app.include_router(comments.router)
app.include_router(votes.router)
app.include_router(settlement.router)
app.include_router(sources.router)
app.include_router(summary.router)
app.include_router(users.router)


@app.get("/healthz")
async def healthz():
    return {"status": "ok"}


@app.get("/system/db-check")
async def check_db():
    try:
        result = app.state.ch_client.query("SELECT version()")
        return {"status": "connected", "clickhouse_version": result.result_rows[0][0]}
    except Exception as e:
        return {"status": "error", "details": str(e)}
