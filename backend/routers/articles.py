from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, HTTPException, Query, Request

from ..schemas import Article
from ..services import article_service, source_service

router = APIRouter(prefix="/articles", tags=["articles"])


@router.get("", response_model=list[Article])
async def list_articles(
    request: Request,
    source: str | None = Query(None, description="Filter by source name (partial match, case-insensitive)"),
    topic: str | None = Query(None, description="Filter by tag/topic (exact match in tags array)"),
    max_length: int | None = Query(None, gt=0, description="Max article text length in characters"),
    search: str | None = Query(None, min_length=1, max_length=200, description="Search across headline, article text, source name, and tags"),
):
    """Return articles with optional filtering by source, topic, length, and free-text search."""
    client = request.app.state.ch_client
    return article_service.get_all_articles(
        client, source=source, max_length=max_length, topic=topic, search=search,
    )


@router.get("/{article_id}")
async def get_article_details(article_id: UUID, request: Request):
    """Return full article details: core data + source + chain + credibility."""
    client = request.app.state.ch_client
    details = article_service.get_article_details(client, article_id)
    if details is None:
        raise HTTPException(status_code=404, detail="Article not found")
    return details


@router.get("/{article_id}/round")
async def get_article_round(article_id: UUID, request: Request):
    """Return the latest round for an article, with odds."""
    client = request.app.state.ch_client
    result = article_service.get_round_for_article(client, article_id)
    if result is None:
        raise HTTPException(status_code=404, detail="No round found for article")
    return result


@router.get("/{article_id}/backsources")
async def get_article_backsources(article_id: UUID, request: Request):
    """Return the cited back-sources for an article, enriched with source metadata.

    Returns an empty ``backsources`` list (not a 404) when the article exists but
    has no back-source rows — the article itself is not validated here since
    back-source data is optional by design.
    """
    client = request.app.state.ch_client
    return source_service.get_article_backsources(client, article_id)
