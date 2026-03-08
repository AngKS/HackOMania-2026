"""Tests for /articles endpoints."""
from __future__ import annotations

import uuid

import pytest

from .conftest import (
    MockQueryResult, ARTICLE_COLUMNS, ARTICLE_ID, SOURCE_COLUMNS,
    SOURCE_ID, make_article_row, make_source_row, NOW,
)


class TestListArticles:
    def test_returns_empty_list(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ARTICLE_COLUMNS, result_rows=[],
        )
        resp = client.get("/articles")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_returns_articles(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ARTICLE_COLUMNS,
            result_rows=[make_article_row(), make_article_row(article_id=uuid.uuid4())],
        )
        resp = client.get("/articles")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 2
        assert data[0]["headline"] == "Test Headline"


class TestGetArticleDetails:
    def _setup_detail_queries(self, mock_ch_client, article_exists=True, source_exists=True):
        """Configure mock to return article, source, chain, and credibility data."""
        responses = []
        if article_exists:
            responses.append(MockQueryResult(
                column_names=ARTICLE_COLUMNS,
                result_rows=[make_article_row()],
            ))
        else:
            responses.append(MockQueryResult())

        if article_exists and source_exists:
            responses.append(MockQueryResult(
                column_names=SOURCE_COLUMNS,
                result_rows=[make_source_row()],
            ))
        else:
            responses.append(MockQueryResult())

        # chain query
        responses.append(MockQueryResult(
            column_names=["source_name", "headline", "position", "is_credible"],
            result_rows=[],
        ))
        # credibility query
        responses.append(MockQueryResult(
            column_names=["vote_choice", "total_votes", "total_credits"],
            result_rows=[],
        ))
        mock_ch_client.query.side_effect = responses

    def test_returns_full_details(self, client, mock_ch_client):
        self._setup_detail_queries(mock_ch_client)
        resp = client.get(f"/articles/{ARTICLE_ID}")
        assert resp.status_code == 200
        data = resp.json()
        assert "article" in data
        assert "source" in data
        assert "chain" in data
        assert "credibility" in data
        assert data["article"]["headline"] == "Test Headline"

    def test_article_not_found_returns_404(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get(f"/articles/{uuid.uuid4()}")
        assert resp.status_code == 404

    def test_source_missing_returns_null_source(self, client, mock_ch_client):
        self._setup_detail_queries(mock_ch_client, source_exists=False)
        resp = client.get(f"/articles/{ARTICLE_ID}")
        assert resp.status_code == 200
        assert resp.json()["source"] is None

    def test_invalid_uuid_returns_422(self, client, mock_ch_client):
        resp = client.get("/articles/not-a-uuid")
        assert resp.status_code == 422

    def test_credibility_with_votes(self, client, mock_ch_client):
        responses = [
            MockQueryResult(column_names=ARTICLE_COLUMNS, result_rows=[make_article_row()]),
            MockQueryResult(column_names=SOURCE_COLUMNS, result_rows=[make_source_row()]),
            MockQueryResult(column_names=["source_name", "headline", "position", "is_credible"], result_rows=[]),
            MockQueryResult(
                column_names=["vote_choice", "total_votes", "total_credits"],
                result_rows=[["credible", 7, 350], ["not_credible", 3, 150]],
            ),
        ]
        mock_ch_client.query.side_effect = responses
        resp = client.get(f"/articles/{ARTICLE_ID}")
        data = resp.json()
        cred = data["credibility"]
        assert cred["credible_votes"] == 7
        assert cred["not_credible_votes"] == 3
        assert cred["total_credits"] == 500
        assert cred["credibility_pct"] == 70.0


class TestGetArticleBacksources:
    def test_returns_backsources(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=[
                "source_id", "name", "domain", "logo_url", "is_credible",
                "community_credibility_pct", "total_rounds", "correctly_voted_rounds",
                "citation",
            ],
            result_rows=[
                [SOURCE_ID, "Reuters", "reuters.com", None, True, 90.0, 20, 18, "cited reuters"],
            ],
        )
        resp = client.get(f"/articles/{ARTICLE_ID}/backsources")
        assert resp.status_code == 200
        data = resp.json()
        assert data["article_id"] == str(ARTICLE_ID)
        assert len(data["backsources"]) == 1
        assert data["backsources"][0]["name"] == "Reuters"
        assert data["backsources"][0]["is_credible"] is True

    def test_no_backsources_returns_empty_list(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get(f"/articles/{ARTICLE_ID}/backsources")
        assert resp.status_code == 200
        assert resp.json()["backsources"] == []
