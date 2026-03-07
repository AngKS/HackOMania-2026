from __future__ import annotations

from fastapi import APIRouter, Request

from ..services import source_service

router = APIRouter(prefix="/sources", tags=["sources"])


@router.get("")
async def list_sources(request: Request):
    """Return all sources as JSON."""
    client = request.app.state.ch_client
    return source_service.get_all_sources(client)
