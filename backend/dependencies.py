from __future__ import annotations

import os
import uuid

from fastapi import Depends, Header, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .services import auth_service

_bearer_scheme = HTTPBearer()

ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "truthstake-admin-dev-key")


async def require_admin(x_admin_key: str = Header(...)) -> str:
    if x_admin_key != ADMIN_API_KEY:
        raise HTTPException(status_code=403, detail="Invalid admin key")
    return x_admin_key


async def get_current_user_id(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer_scheme),
) -> uuid.UUID:
    """Extract and validate JWT from Authorization header, return user_id."""
    try:
        payload = auth_service.decode_jwt(credentials.credentials)
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")

    try:
        user_id = uuid.UUID(payload["sub"])
    except (KeyError, ValueError):
        raise HTTPException(status_code=401, detail="Invalid token payload")

    return user_id


_bearer_scheme_optional = HTTPBearer(auto_error=False)


async def get_current_user_id_optional(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme_optional),
) -> uuid.UUID | None:
    """Like get_current_user_id but returns None instead of 401 if no token."""
    if credentials is None:
        return None
    try:
        payload = auth_service.decode_jwt(credentials.credentials)
        return uuid.UUID(payload["sub"])
    except Exception:
        return None
