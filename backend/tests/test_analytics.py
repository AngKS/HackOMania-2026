"""Tests for /analytics endpoints."""
from __future__ import annotations

import pytest

from backend.services import analytics_service

from .conftest import MockQueryResult


class TestSourceAnalytics:
    def test_returns_confusion_matrix(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["tp", "fn", "tn", "fp", "total_votes", "total_articles", "credible_articles"],
            result_rows=[[40, 10, 30, 20, 100, 5, 3]],
        )
        resp = client.get("/analytics/sources/example.com")
        assert resp.status_code == 200
        data = resp.json()
        assert data["source_url"] == "example.com"
        assert data["tp"] == 40
        assert data["fn"] == 10
        assert data["tn"] == 30
        assert data["fp"] == 20
        assert data["total_votes"] == 100
        assert data["total_articles"] == 5
        assert data["credible_articles"] == 3
        assert data["tp_percentage"] == 40.0
        assert data["fn_percentage"] == 10.0
        assert data["tn_percentage"] == 30.0
        assert data["fp_percentage"] == 20.0
        assert data["public_win_rate"] == 70.0  # (40+30)/100
        assert data["source_credibility_score"] == 60.0  # 3/5

    def test_zero_votes_returns_zero_percentages(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["tp", "fn", "tn", "fp", "total_votes", "total_articles", "credible_articles"],
            result_rows=[[0, 0, 0, 0, 0, 2, 1]],
        )
        resp = client.get("/analytics/sources/unknown.com")
        assert resp.status_code == 200
        data = resp.json()
        assert data["tp_percentage"] == 0.0
        assert data["public_win_rate"] == 0.0
        assert data["source_credibility_score"] == 50.0

    def test_zero_articles_returns_zero_credibility(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["tp", "fn", "tn", "fp", "total_votes", "total_articles", "credible_articles"],
            result_rows=[[0, 0, 0, 0, 0, 0, 0]],
        )
        resp = client.get("/analytics/sources/empty.com")
        assert resp.status_code == 200
        data = resp.json()
        assert data["source_credibility_score"] == 0.0

    def test_all_correct_predictions(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["tp", "fn", "tn", "fp", "total_votes", "total_articles", "credible_articles"],
            result_rows=[[50, 0, 50, 0, 100, 10, 5]],
        )
        resp = client.get("/analytics/sources/perfect.com")
        data = resp.json()
        assert data["public_win_rate"] == 100.0
        assert data["fn_percentage"] == 0.0
        assert data["fp_percentage"] == 0.0


class TestAnalyticsServiceUnit:
    """Unit tests for analytics_service.get_source_analytics."""

    def test_division_by_zero_handling(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["tp", "fn", "tn", "fp", "total_votes", "total_articles", "credible_articles"],
            result_rows=[[0, 0, 0, 0, 0, 0, 0]],
        )
        result = analytics_service.get_source_analytics(mock_ch_client, "test.com")
        assert result["tp_percentage"] == 0.0
        assert result["fn_percentage"] == 0.0
        assert result["tn_percentage"] == 0.0
        assert result["fp_percentage"] == 0.0
        assert result["public_win_rate"] == 0.0
        assert result["source_credibility_score"] == 0.0

    def test_single_vote(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["tp", "fn", "tn", "fp", "total_votes", "total_articles", "credible_articles"],
            result_rows=[[1, 0, 0, 0, 1, 1, 1]],
        )
        result = analytics_service.get_source_analytics(mock_ch_client, "one.com")
        assert result["tp_percentage"] == 100.0
        assert result["public_win_rate"] == 100.0
