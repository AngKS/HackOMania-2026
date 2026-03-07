from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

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


class DevLoginBody(BaseModel):
    email: str = "testuser@example.com"
    name: str = "Test User"


@router.post("/dev-login", response_model=AuthResponse)
async def dev_login(body: DevLoginBody, request: Request):
    """DEV ONLY: Create a test user and return a JWT without Google OAuth."""
    idinfo = {
        "sub": f"dev-{uuid.uuid5(uuid.NAMESPACE_DNS, body.email)}",
        "email": body.email,
        "name": body.name,
        "picture": None,
        "iss": "accounts.google.com",
    }
    client = request.app.state.ch_client
    user = auth_service.upsert_user(client, idinfo)
    token = auth_service.create_jwt(user)
    return AuthResponse(token=token, user=user)
