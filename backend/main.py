import asyncio
import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI

from . import clickhouse
from .instrumented_client import InstrumentedClickHouseClient
from .observability import get_tracer, init_telemetry, shutdown_telemetry
from .routers import analytics, articles, auth, comments, settlement, summary, users, votes
from .services import settlement_service

logger = logging.getLogger("truthstake")
_tracer = get_tracer(__name__)


async def _auto_close_rounds(app: FastAPI):
    """Background task: polls for expired open rounds and auto-settles them."""
    while True:
        try:
            client = app.state.ch_client
            with _tracer.start_as_current_span("auto_close_rounds.check"):
                result = client.query(
                    "SELECT round_id FROM rounds FINAL "
                    "WHERE status = 'open' AND closes_at <= {now:DateTime64(3)}",
                    parameters={
                        "now": datetime.now(timezone.utc).strftime(
                            "%Y-%m-%d %H:%M:%S.%f"
                        )[:-3]
                    },
                )
                for row in result.result_rows:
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

    task = asyncio.create_task(_auto_close_rounds(app))

    yield

    task.cancel()
    shutdown_telemetry()
    if hasattr(app.state, "ch_client"):
        app.state.ch_client.close()
        logger.info("ClickHouse connection closed.")


app = FastAPI(title="Truth Exchange API", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(articles.router)
app.include_router(analytics.router)
app.include_router(comments.router)
app.include_router(votes.router)
app.include_router(settlement.router)
app.include_router(summary.router)
app.include_router(users.router)


@app.get("/system/db-check")
async def check_db():
    try:
        result = app.state.ch_client.query("SELECT version()")
        return {"status": "connected", "clickhouse_version": result.result_rows[0][0]}
    except Exception as e:
        return {"status": "error", "details": str(e)}
