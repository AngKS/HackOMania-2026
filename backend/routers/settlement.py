from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, HTTPException, Request

from ..schemas import RoundInsightResponse
from ..services import round_insight_service, settlement_service

router = APIRouter(prefix="/settlement", tags=["settlement"])


@router.get("/history")
async def list_settled_rounds(request: Request):
    client = request.app.state.ch_client
    return settlement_service.get_settled_rounds(client)


@router.post("/{round_id}")
async def settle_round(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    try:
        return settlement_service.settle_round(client, round_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/{round_id}/insight", response_model=RoundInsightResponse)
async def get_round_insight(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    return round_insight_service.get_round_insight(client, round_id)


@router.get("/{round_id}")
async def get_round_result(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    result = settlement_service.get_round_result(client, round_id)
    if result is None:
        raise HTTPException(status_code=404, detail="Settled round not found")
    return result
