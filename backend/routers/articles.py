from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from sse_starlette.sse import EventSourceResponse

from ..schemas import Article
from ..services import article_service

router = APIRouter(prefix="/articles", tags=["articles"])


@router.get("", response_model=list[Article])
async def list_articles(request: Request):
    """Return all articles as JSON."""
    client = request.app.state.ch_client
    return article_service.get_all_articles(client)


@router.get("/stream", response_model=None)
async def stream_articles(request: Request):
    """Stream new articles via Server-Sent Events."""
    client = request.app.state.ch_client

    async def event_generator():
        async for data in article_service.stream_articles(client):
            if await request.is_disconnected():
                break
            yield {"event": "article", "data": data}

    return EventSourceResponse(event_generator())


@router.get("/{article_id}", response_model=Article)
async def get_article(article_id: UUID, request: Request):
    """Return a single article by ID."""
    client = request.app.state.ch_client
    article = article_service.get_article_by_id(client, article_id)
    if article is None:
        raise HTTPException(status_code=404, detail="Article not found")
    return article
