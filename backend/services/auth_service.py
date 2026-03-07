from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone

import jwt
from dotenv import load_dotenv
from clickhouse_connect.driver import Client
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from ..observability import auth_logins_total, get_tracer
from ..schemas import User

load_dotenv()

_tracer = get_tracer(__name__)

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
JWT_SECRET = os.getenv("JWT_SECRET", "truthstake-dev-secret")
JWT_ALGORITHM = "HS256"
JWT_EXPIRY_HOURS = 24
DEFAULT_USER_CREDITS = int(os.getenv("DEFAULT_USER_CREDITS", "100"))

# Namespace for deterministic UUID5 from Google sub
_GOOGLE_NS = uuid.UUID("6ba7b810-9dad-11d1-80b4-00c04fd430c8")


def verify_google_token(token: str) -> dict:
    """Validate a Google ID token and return the decoded payload.

    Raises ``ValueError`` on any verification failure.
    """
    idinfo = id_token.verify_oauth2_token(
        token, google_requests.Request(), GOOGLE_CLIENT_ID
    )

    if idinfo["iss"] not in ("accounts.google.com", "https://accounts.google.com"):
        raise ValueError("Invalid issuer")

    return idinfo


def _user_id_from_sub(sub: str) -> uuid.UUID:
    """Derive a deterministic UUID from a Google sub."""
    return uuid.uuid5(_GOOGLE_NS, sub)


def upsert_user(client: Client, idinfo: dict) -> User:
    """Insert or update the user in ClickHouse. Returns the User model."""
    with _tracer.start_as_current_span("auth.upsert_user") as span:
        sub: str = idinfo["sub"]
        email: str = idinfo.get("email", "")
        name: str = idinfo.get("name", email.split("@")[0])
        picture: str | None = idinfo.get("picture")

        user_id = _user_id_from_sub(sub)
        now = datetime.now(timezone.utc)

        # Check if user already exists
        result = client.query(
            "SELECT * FROM users FINAL WHERE user_id = {id:UUID}",
            parameters={"id": str(user_id)},
        )

        is_new = not result.result_rows
        span.set_attribute("is_new_user", is_new)
        span.set_attribute("user_id", str(user_id))

        if result.result_rows:
            # Existing user — update name/picture/email, preserve credits
            cols = result.column_names
            existing = dict(zip(cols, result.result_rows[0]))
            client.insert("users", [[
                user_id, sub, name, email, picture,
                int(existing["credits"]),
                existing["created_at"], now,
            ]], column_names=[
                "user_id", "google_sub", "username", "email", "picture_url",
                "credits", "created_at", "updated_at",
            ])
            auth_logins_total.add(1, {"is_new_user": "false"})
            return User(
                user_id=user_id, google_sub=sub, username=name, email=email,
                picture_url=picture, credits=int(existing["credits"]),
                created_at=existing["created_at"], updated_at=now,
            )

        # New user — insert with default starting credits
        client.insert("users", [[
            user_id, sub, name, email, picture, DEFAULT_USER_CREDITS, now, now,
        ]], column_names=[
            "user_id", "google_sub", "username", "email", "picture_url",
            "credits", "created_at", "updated_at",
        ])
        auth_logins_total.add(1, {"is_new_user": "true"})
        return User(
            user_id=user_id, google_sub=sub, username=name, email=email,
            picture_url=picture, credits=DEFAULT_USER_CREDITS,
            created_at=now, updated_at=now,
        )


def create_jwt(user: User) -> str:
    """Issue a JWT containing the user_id and email."""
    payload = {
        "sub": str(user.user_id),
        "email": user.email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRY_HOURS),
        "iat": datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_jwt(token: str) -> dict:
    """Decode and verify a JWT. Raises jwt.exceptions on failure."""
    return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
