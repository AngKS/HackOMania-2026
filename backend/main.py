import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI

from . import clickhouse
from .routers import analytics, articles, auth, comments, settlement, summary, users, votes
from .services import settlement_service


async def _auto_close_rounds(app: FastAPI):
    """Background task: polls for expired open rounds and auto-settles them."""
    while True:
        try:
            client = app.state.ch_client
            result = client.query(
                "SELECT round_id FROM rounds FINAL "
                "WHERE status = 'open' AND closes_at <= {now:DateTime64(3)}",
                parameters={
                    "now": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S.%f")[
                        :-3
                    ]
                },
            )
            for row in result.result_rows:
                round_id = row[0]
                try:
                    settlement_service.settle_round(client, round_id)
                    print(f"Auto-settled round {round_id}")
                except ValueError as e:
                    print(f"Auto-settle skipped for {round_id}: {e}")
        except Exception as e:
            print(f"Auto-close check failed: {e}")
        await asyncio.sleep(10)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        app.state.ch_client = clickhouse.get_clickhouse_client()
        clickhouse.setup_clickhouse_tables(app.state.ch_client)
        print("Connected to ClickHouse — all tables created.")
    except Exception as e:
        print(f"Failed to connect to ClickHouse: {e}")

    task = asyncio.create_task(_auto_close_rounds(app))

    yield

    task.cancel()
    if hasattr(app.state, "ch_client"):
        app.state.ch_client.close()
        print("ClickHouse connection closed.")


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
