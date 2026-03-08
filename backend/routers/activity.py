from __future__ import annotations

from fastapi import APIRouter, Request
from sse_starlette.sse import EventSourceResponse

from .. import clickhouse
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
    # Dedicated client per SSE connection to avoid concurrent session errors
    dedicated_client = clickhouse.get_clickhouse_client()

    async def event_generator():
        try:
            async for event in activity_service.stream_global_activity(dedicated_client):
                if await request.is_disconnected():
                    break
                yield event
        finally:
            dedicated_client.close()

    return EventSourceResponse(event_generator(), ping=15)
