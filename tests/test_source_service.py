"""Tests for source_service.get_article_backsources and
the GET /articles/{article_id}/backsources endpoint.

Strategy
--------
* Unit tests for the service layer mock the ClickHouse client so no live
  DB connection is required.
* Router / integration tests use FastAPI's synchronous TestClient and
  override app.state.ch_client with the same mock.

Both test modules are in this single file for simplicity; split if the
suite grows large.
"""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import source_service


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

ARTICLE_ID = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
SOURCE_ID_1 = uuid.UUID("11111111-1111-1111-1111-111111111111")
SOURCE_ID_2 = uuid.UUID("22222222-2222-2222-2222-222222222222")


def _make_mock_client(rows: list[tuple]) -> MagicMock:
    """Return a mock ClickHouse client whose .query() returns *rows*."""
    mock_result = SimpleNamespace(result_rows=rows)
    client = MagicMock()
    client.query.return_value = mock_result
    return client


# ---------------------------------------------------------------------------
# Unit tests — service layer
# ---------------------------------------------------------------------------


class TestGetArticleBacksources:
    def test_returns_empty_list_when_no_rows(self):
        client = _make_mock_client([])
        result = source_service.get_article_backsources(client, ARTICLE_ID)

        assert result == {"article_id": str(ARTICLE_ID), "backsources": []}

    def test_returns_backsources_list(self):
        rows = [
            (
                SOURCE_ID_1,
                "Reuters",
                "reuters.com",
                "https://cdn/r.png",
                1,
                72.5,
                10,
                7,
                "Original report",
            ),
            (SOURCE_ID_2, "AP News", "apnews.com", None, 0, None, 0, 0, None),
        ]
        client = _make_mock_client(rows)
        result = source_service.get_article_backsources(client, ARTICLE_ID)

        assert result["article_id"] == str(ARTICLE_ID)
        bs = result["backsources"]
        assert len(bs) == 2

        first = bs[0]
        assert first["source_id"] == str(SOURCE_ID_1)
        assert first["name"] == "Reuters"
        assert first["domain"] == "reuters.com"
        assert first["logo_url"] == "https://cdn/r.png"
        assert first["is_credible"] is True
        assert first["community_credibility_pct"] == pytest.approx(72.5)
        assert first["total_rounds"] == 10
        assert first["correctly_voted_rounds"] == 7
        assert first["citation"] == "Original report"

        second = bs[1]
        assert second["source_id"] == str(SOURCE_ID_2)
        assert second["is_credible"] is False
        assert second["community_credibility_pct"] is None
        assert second["citation"] is None

    def test_source_id_returned_as_str_when_native_uuid(self):
        """ClickHouse may return UUIDs as uuid.UUID objects; service must str() them."""
        rows = [
            (SOURCE_ID_1, "Reuters", "reuters.com", None, 1, None, 0, 0, None),
        ]
        client = _make_mock_client(rows)
        result = source_service.get_article_backsources(client, ARTICLE_ID)
        source_id_val = result["backsources"][0]["source_id"]
        assert isinstance(source_id_val, str)
        assert source_id_val == str(SOURCE_ID_1)

    def test_article_id_in_result_is_str(self):
        client = _make_mock_client([])
        result = source_service.get_article_backsources(client, ARTICLE_ID)
        assert isinstance(result["article_id"], str)

    def test_query_passes_article_id_as_str_parameter(self):
        """The parameterised query must receive article_id as a plain string."""
        client = _make_mock_client([])
        source_service.get_article_backsources(client, ARTICLE_ID)

        _args, kwargs = client.query.call_args
        params = kwargs.get("parameters", {})
        assert "article_id" in params
        assert params["article_id"] == str(ARTICLE_ID)

    def test_is_credible_coerced_to_bool_for_truthy_int(self):
        rows = [
            (SOURCE_ID_1, "X", "x.com", None, 1, None, 0, 0, None),
        ]
        client = _make_mock_client(rows)
        result = source_service.get_article_backsources(client, ARTICLE_ID)
        assert result["backsources"][0]["is_credible"] is True

    def test_is_credible_coerced_to_bool_for_falsy_int(self):
        rows = [
            (SOURCE_ID_1, "X", "x.com", None, 0, None, 0, 0, None),
        ]
        client = _make_mock_client(rows)
        result = source_service.get_article_backsources(client, ARTICLE_ID)
        assert result["backsources"][0]["is_credible"] is False


# ---------------------------------------------------------------------------
# Router / integration tests
# ---------------------------------------------------------------------------


@pytest.fixture()
def test_client_with_mock(monkeypatch):
    """Return a FastAPI TestClient with app.state.ch_client replaced by a mock.

    The fixture is a factory: callers pass the rows they want via the
    returned tuple (client, mock_ch_client).
    """
    mock_ch = _make_mock_client([])

    # Override the lifespan so we don't try to connect to a real ClickHouse.
    from contextlib import asynccontextmanager

    @asynccontextmanager
    async def _noop_lifespan(a):
        a.state.ch_client = mock_ch
        yield

    monkeypatch.setattr(app, "router", app.router)  # no-op, just touch
    original_lifespan = app.router.lifespan_context
    app.router.lifespan_context = _noop_lifespan

    with TestClient(app, raise_server_exceptions=True) as c:
        yield c, mock_ch

    app.router.lifespan_context = original_lifespan


class TestArticleBacksourcesEndpoint:
    def test_returns_200_with_empty_list(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(result_rows=[])

        resp = client.get(f"/articles/{ARTICLE_ID}/backsources")

        assert resp.status_code == 200
        body = resp.json()
        assert body["article_id"] == str(ARTICLE_ID)
        assert body["backsources"] == []

    def test_returns_200_with_backsources(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[
                (
                    SOURCE_ID_1,
                    "Reuters",
                    "reuters.com",
                    "https://cdn/r.png",
                    1,
                    72.5,
                    10,
                    7,
                    "Cited here",
                ),
            ]
        )

        resp = client.get(f"/articles/{ARTICLE_ID}/backsources")

        assert resp.status_code == 200
        body = resp.json()
        assert len(body["backsources"]) == 1
        assert body["backsources"][0]["name"] == "Reuters"

    def test_invalid_uuid_returns_422(self, test_client_with_mock):
        client, _mock_ch = test_client_with_mock
        resp = client.get("/articles/not-a-uuid/backsources")
        assert resp.status_code == 422

    def test_endpoint_path_not_shadowed_by_article_detail_route(
        self, test_client_with_mock
    ):
        """GET /{article_id}/backsources must not be swallowed by GET /{article_id}."""
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(result_rows=[])

        resp = client.get(f"/articles/{ARTICLE_ID}/backsources")

        # If the backsources route was wrongly matched by the detail route,
        # the UUID parse of "backsources" would give a 422 or 404, not 200.
        assert resp.status_code == 200
        assert "backsources" in resp.json()
