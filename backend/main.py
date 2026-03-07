from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import clickhouse
from . import models  # noqa: F401 — registers all tables on Base.metadata
from .database import Base, engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    print("Database tables created.")

    try:
        app.state.ch_client = clickhouse.get_clickhouse_client()
        clickhouse.setup_clickhouse_tables(app.state.ch_client)
        print("Successfully connected to ClickHouse!")
    except Exception as e:
        print(f"Failed to connect to ClickHouse: {e}")

    yield

    if hasattr(app.state, "ch_client"):
        app.state.ch_client.close()
        print("ClickHouse connection closed.")


app = FastAPI(title="Truth Exchange API", lifespan=lifespan)


@app.get("/system/db-check")
async def check_db():
    try:
        result = app.state.ch_client.query("SELECT version()")
        return {"status": "connected", "clickhouse_version": result.result_rows[0][0]}
    except Exception as e:
        return {"status": "error", "details": str(e)}
