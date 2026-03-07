from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel

from ..dependencies import require_admin
from ..schemas import AdminUpdateDurationRequest
from ..services import admin_service, settlement_service, vote_service

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


class CreateRoundBody(BaseModel):
    article_id: UUID


@router.post("/rounds")
async def admin_create_round(body: CreateRoundBody, request: Request):
    """Create a new round (admin-protected)."""
    client = request.app.state.ch_client
    try:
        return vote_service.create_round(client, body.article_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/rounds/{round_id}/close")
async def admin_force_close(round_id: UUID, request: Request):
    """Force-close an open round immediately."""
    client = request.app.state.ch_client
    try:
        return admin_service.force_close_round(client, round_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/rounds/{round_id}/duration")
async def admin_update_duration(
    round_id: UUID, body: AdminUpdateDurationRequest, request: Request,
):
    """Extend or shorten an open round's duration."""
    client = request.app.state.ch_client
    if body.new_closes_at is None and body.extend_minutes is None:
        raise HTTPException(
            status_code=400,
            detail="Provide new_closes_at or extend_minutes",
        )
    try:
        return admin_service.update_round_duration(
            client, round_id,
            new_closes_at=body.new_closes_at,
            extend_minutes=body.extend_minutes,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/rounds/current")
async def admin_current_round(request: Request):
    """Get the active round with stakes overview."""
    client = request.app.state.ch_client
    result = admin_service.get_current_round_overview(client)
    if result is None:
        raise HTTPException(status_code=404, detail="No active round")
    return result


@router.get("/rounds/history")
async def admin_round_history(
    request: Request,
    limit: int = Query(50, gt=0, le=200),
    offset: int = Query(0, ge=0),
):
    """List all rounds with outcomes and vote counts."""
    client = request.app.state.ch_client
    return admin_service.get_all_rounds(client, limit=limit, offset=offset)


@router.post("/rounds/{round_id}/settle")
async def admin_force_settle(round_id: UUID, request: Request):
    """Force-settle a closed round immediately (skip grace period)."""
    client = request.app.state.ch_client
    try:
        return settlement_service.settle_round(client, round_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
