from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import clickhouse
from .routers import articles, votes


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        app.state.ch_client = clickhouse.get_clickhouse_client()
        clickhouse.setup_clickhouse_tables(app.state.ch_client)
        print("Connected to ClickHouse — all tables created.")
    except Exception as e:
        print(f"Failed to connect to ClickHouse: {e}")

    yield

    if hasattr(app.state, "ch_client"):
        app.state.ch_client.close()
        print("ClickHouse connection closed.")


app = FastAPI(title="Truth Exchange API", lifespan=lifespan)
app.include_router(articles.router)
app.include_router(votes.router)


@app.get("/system/db-check")
async def check_db():
    try:
        result = app.state.ch_client.query("SELECT version()")
        return {"status": "connected", "clickhouse_version": result.result_rows[0][0]}
    except Exception as e:
        return {"status": "error", "details": str(e)}
