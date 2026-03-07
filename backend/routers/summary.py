from __future__ import annotations

from datetime import date, datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Query, Request

from ..services import summary_service

router = APIRouter(prefix="/summary", tags=["summary"])


@router.get("/daily")
async def get_daily_summary(
    request: Request,
    day: date = Query(default=None, description="Date in YYYY-MM-DD format. Defaults to today."),
):
    client = request.app.state.ch_client
    if day is None:
        day = datetime.now(timezone.utc).date()
    return summary_service.get_daily_summary(client, day)


@router.get("/daily/{user_id}")
async def get_user_daily_summary(
    user_id: UUID,
    request: Request,
    day: date = Query(default=None, description="Date in YYYY-MM-DD format. Defaults to today."),
):
    client = request.app.state.ch_client
    if day is None:
        day = datetime.now(timezone.utc).date()
    return summary_service.get_user_daily_summary(client, user_id, day)
