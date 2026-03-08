"""Tests for /summary endpoints."""
from __future__ import annotations

import uuid
from datetime import date

import pytest

from .conftest import MockQueryResult, USER_ID, NOW


class TestDailySummary:
    def _setup_daily_queries(self, mock_ch_client, mv_row=None, rounds=0, splits=None):
        responses = [
            # mv_daily_activity_store
            MockQueryResult(
                column_names=["total_votes", "unique_voters", "total_credits"],
                result_rows=[mv_row] if mv_row else [[None, None, None]],
            ),
            # rounds settled count
            MockQueryResult(
                column_names=["count()"],
                result_rows=[[rounds]],
            ),
            # vote split
            MockQueryResult(
                column_names=["vote_choice", "count()", "sum(credits_staked)"],
                result_rows=splits or [],
            ),
        ]
        mock_ch_client.query.side_effect = responses

    def test_returns_daily_stats(self, client, mock_ch_client):
        self._setup_daily_queries(
            mock_ch_client,
            mv_row=[50, 10, 2500],
            rounds=3,
            splits=[["credible", 30, 1500], ["not_credible", 20, 1000]],
        )
        resp = client.get("/summary/daily?day=2026-03-08")
        assert resp.status_code == 200
        data = resp.json()
        assert data["date"] == "2026-03-08"
        assert data["total_votes"] == 50
        assert data["unique_voters"] == 10
        assert data["rounds_settled"] == 3
        assert data["credible_votes"] == 30
        assert data["not_credible_votes"] == 20

    def test_defaults_to_today(self, client, mock_ch_client):
        self._setup_daily_queries(mock_ch_client)
        resp = client.get("/summary/daily")
        assert resp.status_code == 200
        assert "date" in resp.json()

    def test_no_activity_returns_zeros(self, client, mock_ch_client):
        self._setup_daily_queries(mock_ch_client)
        resp = client.get("/summary/daily?day=2025-01-01")
        assert resp.status_code == 200
        data = resp.json()
        assert data["total_votes"] == 0
        assert data["unique_voters"] == 0
        assert data["rounds_settled"] == 0

    def test_invalid_date_format_returns_422(self, client, mock_ch_client):
        resp = client.get("/summary/daily?day=not-a-date")
        assert resp.status_code == 422


class TestUserDailySummary:
    def test_returns_user_daily_stats(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "credits_staked", "payout_received", "is_correct"],
            result_rows=[
                ["credible", 50, 80, 1],
                ["not_credible", 30, 0, 0],
            ],
        )
        resp = client.get(f"/summary/daily/{USER_ID}?day=2026-03-08")
        assert resp.status_code == 200
        data = resp.json()
        assert data["user_id"] == str(USER_ID)
        assert data["rounds_participated"] == 2
        assert data["wins"] == 1
        assert data["losses"] == 1
        assert data["total_staked"] == 80
        assert data["total_earned"] == 80
        assert data["net_profit"] == 0

    def test_no_votes_returns_zeros(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "credits_staked", "payout_received", "is_correct"],
            result_rows=[],
        )
        resp = client.get(f"/summary/daily/{USER_ID}?day=2026-03-08")
        assert resp.status_code == 200
        data = resp.json()
        assert data["rounds_participated"] == 0
        assert data["net_profit"] == 0

    def test_unsettled_votes_not_counted_as_wins_or_losses(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "credits_staked", "payout_received", "is_correct"],
            result_rows=[
                ["credible", 50, None, None],  # unsettled
            ],
        )
        resp = client.get(f"/summary/daily/{USER_ID}?day=2026-03-08")
        data = resp.json()
        assert data["rounds_participated"] == 1
        assert data["wins"] == 0
        assert data["losses"] == 0
        assert data["total_staked"] == 50
        assert data["total_earned"] == 0

    def test_negative_net_profit(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "credits_staked", "payout_received", "is_correct"],
            result_rows=[
                ["credible", 100, 0, 0],
            ],
        )
        resp = client.get(f"/summary/daily/{USER_ID}?day=2026-03-08")
        data = resp.json()
        assert data["net_profit"] == -100
