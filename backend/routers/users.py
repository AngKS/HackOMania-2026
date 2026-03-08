from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Request

from ..dependencies import get_current_user_id
from ..schemas import User
from ..services import user_service

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=User)
async def get_my_profile(
    request: Request,
    user_id: uuid.UUID = Depends(get_current_user_id),
):
    """Return the authenticated user's profile."""
    client = request.app.state.ch_client
    user = user_service.get_user_profile(client, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/me/transactions")
async def get_my_transactions(
    request: Request,
    user_id: uuid.UUID = Depends(get_current_user_id),
):
    """Return the authenticated user's credit transaction history."""
    client = request.app.state.ch_client
    return user_service.get_user_transactions(client, user_id)


@router.get("/me/stats")
async def get_my_stats(
    request: Request,
    user_id: uuid.UUID = Depends(get_current_user_id),
):
    """Return the authenticated user's betting stats and win rate."""
    client = request.app.state.ch_client
    return user_service.get_user_stats(client, user_id)
