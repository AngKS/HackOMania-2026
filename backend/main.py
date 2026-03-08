import asyncio
import logging
import os
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import clickhouse
from .instrumented_client import InstrumentedClickHouseClient
from .observability import get_tracer, init_telemetry, shutdown_telemetry
from .routers import activity, admin, analytics, articles, auth, comments, settlement, sources, summary, users, votes
from .services import settlement_service

logger = logging.getLogger("truthstake")
_tracer = get_tracer(__name__)


async def _auto_close_and_settle(app: FastAPI):
    """Background task: two-phase round lifecycle.

    Phase 1 — close expired open rounds (no more votes accepted).
    Phase 2 — settle rounds that have been closed for at least 5 seconds
              (grace period for in-flight votes to land).
    """
    GRACE_SECONDS = 30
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


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_telemetry(app)

    try:
        raw_client = clickhouse.get_clickhouse_client()
        clickhouse.setup_clickhouse_tables(raw_client)
        app.state.ch_client = InstrumentedClickHouseClient(raw_client)
        logger.info("Connected to ClickHouse — all tables created.")
    except Exception:
        logger.error("Failed to connect to ClickHouse", exc_info=True)

    task = asyncio.create_task(_auto_close_and_settle(app))

    bot_task = None
    if os.getenv("ENABLE_BOT_AGENTS", "true").lower() == "true":
        from .bots.bot_loop import bot_voting_loop

        bot_task = asyncio.create_task(bot_voting_loop(app))
        logger.info("Bot agents enabled — background loop started.")

    yield

    task.cancel()
    if bot_task is not None:
        bot_task.cancel()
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


@app.get("/system/db-check")
async def check_db():
    try:
        result = app.state.ch_client.query("SELECT version()")
        return {"status": "connected", "clickhouse_version": result.result_rows[0][0]}
    except Exception as e:
        return {"status": "error", "details": str(e)}
