from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from uuid import UUID

from clickhouse_connect.driver import Client

from ..schemas import Article


def get_all_articles(client: Client) -> list[Article]:
    """Fetch all deduplicated articles from ClickHouse."""
    result = client.query(
        "SELECT * FROM articles FINAL ORDER BY created_at DESC"
    )
    columns = result.column_names
    return [
        Article(**dict(zip(columns, row)))
        for row in result.result_rows
    ]


def get_article_by_id(client: Client, article_id: UUID) -> Article | None:
    """Fetch a single article by ID."""
    result = client.query(
        "SELECT * FROM articles FINAL WHERE article_id = {id:UUID}",
        parameters={"id": str(article_id)},
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    return Article(**dict(zip(columns, result.result_rows[0])))


async def stream_articles(client: Client, interval: int = 5):
    """Async generator that yields new articles as SSE events."""
    last_seen = datetime.now(timezone.utc)

    while True:
        result = client.query(
            "SELECT * FROM articles FINAL "
            "WHERE created_at > {since:DateTime64(3)} "
            "ORDER BY created_at ASC",
            parameters={"since": last_seen.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]},
        )

        for row in result.result_rows:
            columns = result.column_names
            article = Article(**dict(zip(columns, row)))
            last_seen = article.created_at
            yield article.model_dump_json()

        await asyncio.sleep(interval)
