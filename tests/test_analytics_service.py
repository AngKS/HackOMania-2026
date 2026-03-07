"""Tests for analytics_service and the GET /analytics/sources/{source_url} endpoint.

Unit tests mock the ClickHouse client; router integration tests use
FastAPI's synchronous TestClient with the same mock.
"""

from __future__ import annotations

from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import analytics_service


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _make_mock_client(rows: list[tuple]) -> MagicMock:
    """Return a mock ClickHouse client whose .query() returns *rows*."""
    client = MagicMock()
    client.query.return_value = SimpleNamespace(result_rows=rows)
    return client


# ---------------------------------------------------------------------------
# Unit tests — analytics_service.get_source_analytics
# ---------------------------------------------------------------------------


class TestGetSourceAnalytics:
    """Service-layer unit tests with a mocked ClickHouse client."""

    def test_returns_zeros_when_no_data(self):
        """Unknown source produces all-zero metrics."""
        client = _make_mock_client([(0, 0, 0, 0, 0, 0, 0)])
        result = analytics_service.get_source_analytics(client, "unknown.com")

        assert result["source_url"] == "unknown.com"
        assert result["total_votes"] == 0
        assert result["total_articles"] == 0
        assert result["credible_articles"] == 0
        assert result["tp"] == 0
        assert result["fn"] == 0
        assert result["tn"] == 0
        assert result["fp"] == 0
        assert result["tp_percentage"] == 0.0
        assert result["fn_percentage"] == 0.0
        assert result["tn_percentage"] == 0.0
        assert result["fp_percentage"] == 0.0
        assert result["public_win_rate"] == 0.0
        assert result["source_credibility_score"] == 0.0

    def test_credible_source_all_correct_votes(self):
        """Credible source where every user voted 'credible' — 100 % TP."""
        # tp=5, fn=0, tn=0, fp=0, total_votes=5, total_articles=2, credible=2
        client = _make_mock_client([(5, 0, 0, 0, 5, 2, 2)])
        result = analytics_service.get_source_analytics(client, "reuters.com")

        assert result["tp"] == 5
        assert result["fn"] == 0
        assert result["tp_percentage"] == 100.0
        assert result["fn_percentage"] == 0.0
        assert result["public_win_rate"] == 100.0
        assert result["source_credibility_score"] == 100.0

    def test_credible_source_mixed_votes(self):
        """Credible source with some users voting 'not_credible' (FN)."""
        # tp=7, fn=3, tn=0, fp=0, total_votes=10, articles=3, credible=3
        client = _make_mock_client([(7, 3, 0, 0, 10, 3, 3)])
        result = analytics_service.get_source_analytics(client, "straitstimes.com")

        assert result["tp"] == 7
        assert result["fn"] == 3
        assert result["tp_percentage"] == 70.0
        assert result["fn_percentage"] == 30.0
        assert result["public_win_rate"] == 70.0
        assert result["source_credibility_score"] == 100.0

    def test_non_credible_source_all_correct_votes(self):
        """Fake source where every user correctly voted 'not_credible' — 100 % TN."""
        # tp=0, fn=0, tn=8, fp=0, total_votes=8, articles=4, credible=0
        client = _make_mock_client([(0, 0, 8, 0, 8, 4, 0)])
        result = analytics_service.get_source_analytics(client, "fakenews.example")

        assert result["tn"] == 8
        assert result["fp"] == 0
        assert result["tn_percentage"] == 100.0
        assert result["fp_percentage"] == 0.0
        assert result["public_win_rate"] == 100.0
        assert result["source_credibility_score"] == 0.0

    def test_non_credible_source_mixed_votes(self):
        """Fake source where some users were fooled (FP)."""
        # tp=0, fn=0, tn=7, fp=3, total_votes=10, articles=3, credible=0
        client = _make_mock_client([(0, 0, 7, 3, 10, 3, 0)])
        result = analytics_service.get_source_analytics(client, "fakenews.example")

        assert result["tn"] == 7
        assert result["fp"] == 3
        assert result["tn_percentage"] == 70.0
        assert result["fp_percentage"] == 30.0
        assert result["public_win_rate"] == 70.0
        assert result["source_credibility_score"] == 0.0

    def test_articles_with_no_votes(self):
        """Source has articles but no votes yet — percentages must be 0."""
        # tp=0, fn=0, tn=0, fp=0, total_votes=0, articles=5, credible=5
        client = _make_mock_client([(0, 0, 0, 0, 0, 5, 5)])
        result = analytics_service.get_source_analytics(client, "newsite.com")

        assert result["total_votes"] == 0
        assert result["total_articles"] == 5
        assert result["credible_articles"] == 5
        assert result["tp_percentage"] == 0.0
        assert result["public_win_rate"] == 0.0
        assert result["source_credibility_score"] == 100.0

    def test_percentage_rounding(self):
        """Percentages are rounded to 1 decimal place."""
        # tp=1, fn=2, tn=0, fp=0, total_votes=3 → tp_pct = 33.3
        client = _make_mock_client([(1, 2, 0, 0, 3, 1, 1)])
        result = analytics_service.get_source_analytics(client, "x.com")

        assert result["tp_percentage"] == 33.3
        assert result["fn_percentage"] == 66.7

    def test_query_uses_parameterised_source_url(self):
        """The ClickHouse query must pass source_url as a parameter."""
        client = _make_mock_client([(0, 0, 0, 0, 0, 0, 0)])
        analytics_service.get_source_analytics(client, "test.com")

        _args, kwargs = client.query.call_args
        assert kwargs["parameters"]["source_url"] == "test.com"

    def test_query_uses_final_on_all_tables(self):
        """All three ReplacingMergeTree tables must use FINAL."""
        import re

        client = _make_mock_client([(0, 0, 0, 0, 0, 0, 0)])
        analytics_service.get_source_analytics(client, "x.com")

        query_str = client.query.call_args[0][0]
        # Whitespace-agnostic checks (alignment may add extra spaces)
        assert re.search(r"votes\s+FINAL", query_str)
        assert re.search(r"articles\s+FINAL", query_str)
        assert re.search(r"sources\s+FINAL", query_str)
        # FINAL should appear in both subqueries (confusion + credibility)
        assert len(re.findall(r"articles\s+FINAL", query_str)) == 2
        assert len(re.findall(r"sources\s+FINAL", query_str)) == 2

    def test_query_uses_countif(self):
        """The query must use countIf() for the confusion matrix."""
        client = _make_mock_client([(0, 0, 0, 0, 0, 0, 0)])
        analytics_service.get_source_analytics(client, "x.com")

        query_str = client.query.call_args[0][0]
        assert "countIf" in query_str

    def test_single_query_call(self):
        """Everything should be computed in a single ClickHouse round-trip."""
        client = _make_mock_client([(0, 0, 0, 0, 0, 0, 0)])
        analytics_service.get_source_analytics(client, "x.com")

        assert client.query.call_count == 1


# ---------------------------------------------------------------------------
# Router / integration tests
# ---------------------------------------------------------------------------


@pytest.fixture()
def test_client_with_mock(monkeypatch):
    """FastAPI TestClient with app.state.ch_client replaced by a mock."""
    mock_ch = _make_mock_client([(0, 0, 0, 0, 0, 0, 0)])

    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def _noop_lifespan(a):
        a.state.ch_client = mock_ch
        yield

    original_lifespan = app.router.lifespan_context
    app.router.lifespan_context = _noop_lifespan

    with TestClient(app, raise_server_exceptions=True) as c:
        yield c, mock_ch

    app.router.lifespan_context = original_lifespan


class TestAnalyticsEndpoint:
    def test_returns_200_with_zeros_for_unknown_source(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[(0, 0, 0, 0, 0, 0, 0)]
        )

        resp = client.get("/analytics/sources/unknown.com")
        assert resp.status_code == 200
        body = resp.json()
        assert body["source_url"] == "unknown.com"
        assert body["total_votes"] == 0
        assert body["public_win_rate"] == 0.0
        assert body["source_credibility_score"] == 0.0

    def test_returns_200_with_computed_metrics(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        # tp=6, fn=4, tn=0, fp=0, total_votes=10, articles=3, credible=3
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[(6, 4, 0, 0, 10, 3, 3)]
        )

        resp = client.get("/analytics/sources/straitstimes.com")
        assert resp.status_code == 200
        body = resp.json()
        assert body["tp"] == 6
        assert body["fn"] == 4
        assert body["tp_percentage"] == 60.0
        assert body["fn_percentage"] == 40.0
        assert body["public_win_rate"] == 60.0
        assert body["source_credibility_score"] == 100.0

    def test_domain_with_dots_routes_correctly(self, test_client_with_mock):
        """Dots in the source domain must not break FastAPI routing."""
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[(0, 0, 0, 0, 0, 0, 0)]
        )

        resp = client.get("/analytics/sources/sub.domain.example.com")
        assert resp.status_code == 200
        assert resp.json()["source_url"] == "sub.domain.example.com"

    def test_response_matches_pydantic_schema(self, test_client_with_mock):
        """Response must contain all fields defined in SourceAnalyticsResponse."""
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[(1, 2, 3, 4, 10, 5, 3)]
        )

        resp = client.get("/analytics/sources/test.com")
        assert resp.status_code == 200
        body = resp.json()

        expected_keys = {
            "source_url",
            "total_votes",
            "total_articles",
            "credible_articles",
            "tp",
            "fn",
            "tn",
            "fp",
            "tp_percentage",
            "fn_percentage",
            "tn_percentage",
            "fp_percentage",
            "public_win_rate",
            "source_credibility_score",
        }
        assert set(body.keys()) == expected_keys

    def test_all_percentage_fields_are_floats(self, test_client_with_mock):
        """Percentage metrics must be returned as floats, not ints."""
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[(5, 0, 5, 0, 10, 2, 1)]
        )

        resp = client.get("/analytics/sources/x.com")
        body = resp.json()
        for key in [
            "tp_percentage",
            "fn_percentage",
            "tn_percentage",
            "fp_percentage",
            "public_win_rate",
            "source_credibility_score",
        ]:
            assert isinstance(body[key], float), f"{key} should be float"
