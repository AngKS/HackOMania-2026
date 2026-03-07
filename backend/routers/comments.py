from __future__ import annotations

import asyncio
import json
from uuid import UUID

from fastapi import APIRouter, Request
from sse_starlette.sse import EventSourceResponse

from ..schemas import CommentCreate
from ..services import comment_service
from ..services.sse_manager import manager

router = APIRouter(tags=["comments"])


@router.get("/articles/{article_id}/comments")
async def list_comments(article_id: UUID, request: Request):
    """Return all comments for an article, ordered chronologically."""
    client = request.app.state.ch_client
    return comment_service.get_comments(client, article_id)


@router.post("/articles/{article_id}/comments", status_code=201)
async def create_comment(article_id: UUID, body: CommentCreate, request: Request):
    """Save a comment to ClickHouse and broadcast it to SSE subscribers."""
    client = request.app.state.ch_client
    comment = comment_service.add_comment(
        client,
        article_id=article_id,
        user_id=body.user_id,
        content=body.content,
        parent_comment_id=body.parent_comment_id,
    )
    await manager.publish(str(article_id), comment)
    return comment


@router.get("/articles/{article_id}/comments/stream")
async def stream_comments(article_id: UUID, request: Request):
    """Stream new comments for an article via Server-Sent Events.

    Uses an in-memory pub/sub manager (``SSEManager``) instead of polling
    ClickHouse.  Each connected client gets its own ``asyncio.Queue``.
    When a comment is POSTed, the queue receives the data instantly.

    A 30-second timeout on ``queue.get()`` lets us periodically check
    ``request.is_disconnected()`` so the generator exits cleanly when the
    client drops.  ``sse_starlette``'s built-in ``ping`` keeps the HTTP
    connection alive between real events.
    """

    async def event_generator():
        async with manager.subscribe(str(article_id)) as queue:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    data = await asyncio.wait_for(queue.get(), timeout=30.0)
                    yield {"event": "comment", "data": json.dumps(data)}
                except asyncio.TimeoutError:
                    continue

    return EventSourceResponse(event_generator(), ping=15)
