"""Tests for /auth endpoints and JWT handling."""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch, MagicMock

import jwt
import pytest

from backend.services import auth_service
from backend.schemas import User

from .conftest import (
    MockQueryResult, USER_COLUMNS, USER_ID, NOW,
    make_user_row,
)


# ── POST /auth/dev-login ─────────────────────────────────────────────

class TestDevLogin:
    def test_dev_login_creates_user_and_returns_jwt(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()  # user not found
        resp = client.post("/auth/dev-login", json={
            "email": "dev@test.com",
            "name": "Dev User",
        })
        assert resp.status_code == 200
        data = resp.json()
        assert "token" in data
        assert data["user"]["email"] == "dev@test.com"
        assert data["user"]["username"] == "Dev User"
        assert data["user"]["credits"] == 100

    def test_dev_login_existing_user_preserves_credits(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=USER_COLUMNS,
            result_rows=[make_user_row(credits=42)],
        )
        resp = client.post("/auth/dev-login", json={
            "email": "dev@test.com",
            "name": "Dev User",
        })
        assert resp.status_code == 200
        assert resp.json()["user"]["credits"] == 42

    def test_dev_login_default_values(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.post("/auth/dev-login", json={})
        assert resp.status_code == 200
        data = resp.json()
        assert data["user"]["email"] == "testuser@example.com"
        assert data["user"]["username"] == "Test User"

    def test_dev_login_jwt_is_decodable(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.post("/auth/dev-login", json={"email": "a@b.com", "name": "A"})
        token = resp.json()["token"]
        payload = auth_service.decode_jwt(token)
        assert "sub" in payload
        assert payload["email"] == "a@b.com"


# ── POST /auth/google ────────────────────────────────────────────────

class TestGoogleLogin:
    def test_invalid_google_token_returns_401(self, client, mock_ch_client):
        with patch.object(auth_service, "verify_google_token", side_effect=ValueError("bad")):
            resp = client.post("/auth/google", json={"credential": "invalid-token"})
        assert resp.status_code == 401
        assert "Invalid Google token" in resp.json()["detail"]

    def test_valid_google_token_returns_jwt(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()  # new user
        fake_idinfo = {
            "sub": "google-sub-xyz",
            "email": "guser@gmail.com",
            "name": "Google User",
            "picture": "https://pic.example.com/photo.jpg",
            "iss": "accounts.google.com",
        }
        with patch.object(auth_service, "verify_google_token", return_value=fake_idinfo):
            resp = client.post("/auth/google", json={"credential": "valid-token"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["user"]["email"] == "guser@gmail.com"
        assert "token" in data

    def test_google_login_missing_credential_field(self, client):
        resp = client.post("/auth/google", json={})
        assert resp.status_code == 422


# ── JWT service unit tests ───────────────────────────────────────────

class TestJWT:
    def test_create_and_decode_jwt(self):
        user = User(user_id=USER_ID, username="test", email="t@t.com")
        token = auth_service.create_jwt(user)
        payload = auth_service.decode_jwt(token)
        assert payload["sub"] == str(USER_ID)
        assert payload["email"] == "t@t.com"

    def test_expired_jwt_raises(self):
        user = User(user_id=USER_ID, username="test", email="t@t.com")
        payload = {
            "sub": str(user.user_id),
            "email": user.email,
            "exp": datetime.now(timezone.utc) - timedelta(hours=1),
            "iat": datetime.now(timezone.utc) - timedelta(hours=25),
        }
        token = jwt.encode(payload, auth_service.JWT_SECRET, algorithm="HS256")
        with pytest.raises(jwt.ExpiredSignatureError):
            auth_service.decode_jwt(token)

    def test_tampered_jwt_raises(self):
        user = User(user_id=USER_ID, username="test", email="t@t.com")
        token = auth_service.create_jwt(user)
        tampered = token[:-5] + "XXXXX"
        with pytest.raises(Exception):
            auth_service.decode_jwt(tampered)

    def test_jwt_with_wrong_secret_raises(self):
        payload = {
            "sub": str(USER_ID),
            "email": "t@t.com",
            "exp": datetime.now(timezone.utc) + timedelta(hours=1),
            "iat": datetime.now(timezone.utc),
        }
        token = jwt.encode(payload, "wrong-secret", algorithm="HS256")
        with pytest.raises(jwt.InvalidSignatureError):
            auth_service.decode_jwt(token)

    def test_deterministic_user_id_from_sub(self):
        id1 = auth_service._user_id_from_sub("same-sub")
        id2 = auth_service._user_id_from_sub("same-sub")
        id3 = auth_service._user_id_from_sub("different-sub")
        assert id1 == id2
        assert id1 != id3
