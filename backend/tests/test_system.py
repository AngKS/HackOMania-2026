"""Tests for system and miscellaneous endpoints."""
from __future__ import annotations

from unittest.mock import MagicMock

import pytest

from .conftest import MockQueryResult


class TestDbCheck:
    def test_returns_version(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["version()"],
            result_rows=[["24.3.1"]],
        )
        resp = client.get("/system/db-check")
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "connected"
        assert data["clickhouse_version"] == "24.3.1"

    def test_returns_error_on_failure(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = Exception("connection refused")
        resp = client.get("/system/db-check")
        assert resp.status_code == 200  # endpoint catches errors
        data = resp.json()
        assert data["status"] == "error"
        assert "connection refused" in data["details"]


class TestCORSAndRouting:
    def test_unknown_route_returns_404(self, client):
        resp = client.get("/nonexistent")
        assert resp.status_code == 404

    def test_wrong_method_returns_405(self, client):
        resp = client.delete("/articles")
        assert resp.status_code == 405


class TestSchemaValidation:
    """Validate that Pydantic models enforce constraints at the API boundary."""

    def test_place_vote_body_rejects_zero_credits(self, client, mock_ch_client):
        resp = client.post(f"/rounds/{'0' * 8}-{'0' * 4}-{'0' * 4}-{'0' * 4}-{'0' * 12}/vote", json={
            "user_id": "cccccccc-cccc-cccc-cccc-cccccccccccc",
            "vote_choice": "credible",
            "credits_staked": 0,
        })
        assert resp.status_code == 422

    def test_comment_create_rejects_empty_string(self, client, mock_ch_client):
        resp = client.post(f"/articles/{'b' * 8}-{'b' * 4}-{'b' * 4}-{'b' * 4}-{'b' * 12}/comments", json={
            "user_id": "cccccccc-cccc-cccc-cccc-cccccccccccc",
            "content": "",
        })
        assert resp.status_code == 422

    def test_google_auth_missing_credential(self, client):
        resp = client.post("/auth/google", json={})
        assert resp.status_code == 422
