"""Tests for /users endpoints."""
from __future__ import annotations

import uuid

import pytest

from .conftest import (
    MockQueryResult, USER_COLUMNS, VOTE_COLUMNS, USER_ID,
    make_user_row, make_vote_row, NOW,
)


class TestGetMyProfile:
    def test_returns_user_profile(self, client, mock_ch_client, auth_header):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=USER_COLUMNS,
            result_rows=[make_user_row()],
        )
        resp = client.get("/users/me", headers=auth_header)
        assert resp.status_code == 200
        data = resp.json()
        assert data["username"] == "testuser"
        assert data["credits"] == 100

    def test_user_not_found_returns_404(self, client, mock_ch_client, auth_header):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get("/users/me", headers=auth_header)
        assert resp.status_code == 404

    def test_no_auth_returns_401(self, client):
        resp = client.get("/users/me")
        assert resp.status_code == 401

    def test_invalid_token_returns_401(self, client):
        resp = client.get("/users/me", headers={"Authorization": "Bearer bad-token"})
        assert resp.status_code == 401

    def test_empty_bearer_returns_403(self, client):
        resp = client.get("/users/me", headers={"Authorization": "Bearer "})
        # FastAPI HTTPBearer rejects empty credentials
        assert resp.status_code in (401, 403)


class TestGetMyStats:
    def test_returns_stats_with_votes(self, client, mock_ch_client, auth_header):
        # Stats query returns aggregated data
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["total_bets", "wins", "losses", "total_staked", "total_earned"],
            result_rows=[[10, 7, 3, 500, 800]],
        )
        resp = client.get("/users/me/stats", headers=auth_header)
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_bets"] == 10
        assert data["wins"] == 7
        assert data["losses"] == 3
        assert data["win_rate"] == 70.0
        assert data["total_staked"] == 500
        assert data["total_earned"] == 800

    def test_returns_zero_stats_for_new_user(self, client, mock_ch_client, auth_header):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["total_bets", "wins", "losses", "total_staked", "total_earned"],
            result_rows=[[0, 0, 0, None, None]],
        )
        resp = client.get("/users/me/stats", headers=auth_header)
        assert resp.status_code == 200
        data = resp.json()
        assert data["win_rate"] == 0.0
        assert data["total_bets"] == 0
        assert data["total_staked"] == 0
        assert data["total_earned"] == 0

    def test_no_auth_returns_401(self, client):
        resp = client.get("/users/me/stats")
        assert resp.status_code == 401
