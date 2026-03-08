from __future__ import annotations

import asyncio

from fastapi import APIRouter, Request
from sse_starlette.sse import EventSourceResponse

from ..services import activity_service

router = APIRouter(tags=["activity"])


@router.get("/activity/online")
async def get_online_count(request: Request):
    """Return estimated online user + agent count."""
    client = request.app.state.ch_client
    return activity_service.get_online_count(client)


@router.get("/activity/stream")
async def stream_activity(request: Request):
    """Stream global activity (votes and comments) via Server-Sent Events."""
    client = request.app.state.ch_client

    async def event_generator():
        async for event in activity_service.stream_global_activity(client):
            if await request.is_disconnected():
                break
            yield event

    return EventSourceResponse(event_generator(), ping=15)
