from __future__ import annotations

import asyncio
import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from sse_starlette.sse import EventSourceResponse

from ..dependencies import get_current_user_id
from ..schemas import CommentCreate
from ..services import comment_service

router = APIRouter(tags=["comments"])


@router.get("/articles/{article_id}/comments")
async def list_comments(article_id: UUID, request: Request):
    """Return all comments for an article, ordered chronologically."""
    client = request.app.state.ch_client
    return comment_service.get_comments(client, article_id)


@router.post("/articles/{article_id}/comments", status_code=201)
async def create_comment(article_id: UUID, body: CommentCreate, request: Request):
    """Save a comment to ClickHouse."""
    client = request.app.state.ch_client
    try:
        return comment_service.add_comment(
            client,
            article_id=article_id,
            user_id=body.user_id,
            content=body.content,
            parent_comment_id=body.parent_comment_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/articles/{article_id}/comments/{comment_id}/upvote", status_code=200)
async def upvote_comment(
    article_id: UUID,
    comment_id: UUID,
    request: Request,
    user_id: UUID = Depends(get_current_user_id),
):
    """Record an upvote on a comment."""
    client = request.app.state.ch_client
    return comment_service.upvote_comment(client, article_id, comment_id, user_id)


@router.get("/articles/{article_id}/comments/stream")
async def stream_comments(article_id: UUID, request: Request):
    """Stream new comments for an article via Server-Sent Events.

    Polls ClickHouse on an interval, yielding only comments created since
    the last check.  Consistent with the vote-stream pattern.
    """
    client = request.app.state.ch_client

    async def event_generator():
        last_count = 0
        for _ in range(600):  # 600 × 3s = 30 min max
            if await request.is_disconnected():
                break
            comments = comment_service.get_comments(client, article_id)
            if len(comments) > last_count:
                for c in comments[last_count:]:
                    yield {"event": "comment", "data": json.dumps(c)}
                last_count = len(comments)
            await asyncio.sleep(3)

    return EventSourceResponse(event_generator(), ping=15)
