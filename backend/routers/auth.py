from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request

from ..schemas import AuthResponse, GoogleAuthRequest
from ..services import auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/google", response_model=AuthResponse)
async def google_login(body: GoogleAuthRequest, request: Request):
    """Exchange a Google ID token for a TruthStake JWT."""
    try:
        idinfo = auth_service.verify_google_token(body.credential)
    except ValueError as e:
        raise HTTPException(status_code=401, detail=f"Invalid Google token: {e}")

    client = request.app.state.ch_client
    user = auth_service.upsert_user(client, idinfo)
    token = auth_service.create_jwt(user)

    return AuthResponse(token=token, user=user)
