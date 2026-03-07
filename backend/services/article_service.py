from __future__ import annotations

import asyncio
import json
from datetime import datetime, timezone
from uuid import UUID

from clickhouse_connect.driver import Client

from ..schemas import Article, Source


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


def _get_source(client: Client, source_id: UUID) -> Source | None:
    """Fetch the source for an article."""
    result = client.query(
        "SELECT * FROM sources FINAL WHERE source_id = {id:UUID}",
        parameters={"id": str(source_id)},
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    return Source(**dict(zip(columns, result.result_rows[0])))


def _get_chain(client: Client, article_id: UUID) -> list[dict]:
    """Fetch the article's source lineage chain."""
    result = client.query(
        "SELECT source_name, headline, position, is_credible "
        "FROM article_chains "
        "WHERE article_id = {id:UUID} "
        "ORDER BY position ASC",
        parameters={"id": str(article_id)},
    )
    return [
        {
            "source_name": row[0],
            "headline": row[1],
            "position": row[2],
            "is_credible": bool(row[3]),
        }
        for row in result.result_rows
    ]


def _get_credibility(client: Client, article_id: UUID) -> dict:
    """Get aggregated vote stats for an article from the MV store."""
    result = client.query(
        "SELECT vote_choice, sum(total_votes), sum(total_credits) "
        "FROM mv_round_vote_stats_store "
        "WHERE round_id IN ("
        "  SELECT round_id FROM rounds FINAL WHERE article_id = {id:UUID}"
        ") "
        "GROUP BY vote_choice",
        parameters={"id": str(article_id)},
    )
    credible = 0
    not_credible = 0
    total_credits = 0
    for row in result.result_rows:
        if row[0] == "credible":
            credible = int(row[1])
            total_credits += int(row[2])
        elif row[0] == "not_credible":
            not_credible = int(row[1])
            total_credits += int(row[2])

    total_votes = credible + not_credible
    pct = round(credible / total_votes * 100, 1) if total_votes > 0 else None

    return {
        "credible_votes": credible,
        "not_credible_votes": not_credible,
        "total_credits": total_credits,
        "credibility_pct": pct,
    }


def get_article_details(client: Client, article_id: UUID) -> dict | None:
    """Combine article, source, chain, and credibility into one response."""
    article = get_article_by_id(client, article_id)
    if article is None:
        return None

    source = _get_source(client, article.source_id)

    return {
        "article": article.model_dump(mode="json"),
        "source": source.model_dump(mode="json") if source else None,
        "chain": _get_chain(client, article_id),
        "credibility": _get_credibility(client, article_id),
    }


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


async def stream_article_updates(client: Client, article_id: UUID, interval: int = 3):
    """Async generator that yields live vote/credibility updates for a specific article."""
    last_state = None

    while True:
        credibility = _get_credibility(client, article_id)
        current = (credibility["credible_votes"], credibility["not_credible_votes"], credibility["total_credits"])

        if current != last_state:
            last_state = current
            yield json.dumps({
                "article_id": str(article_id),
                **credibility,
            })

        await asyncio.sleep(interval)
