"""Shared fixtures for TruthStake backend tests.

Provides a mock ClickHouse client, a FastAPI TestClient, and helpers for
creating authenticated requests and seeding test data.
"""
from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Any
from unittest.mock import MagicMock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.services import auth_service
from backend.schemas import User


# ── Deterministic IDs for test data ──────────────────────────────────

SOURCE_ID = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
SOURCE_ID_2 = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaab")
ARTICLE_ID = uuid.UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
ARTICLE_ID_2 = uuid.UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbc")
USER_ID = uuid.UUID("cccccccc-cccc-cccc-cccc-cccccccccccc")
USER_ID_2 = uuid.UUID("cccccccc-cccc-cccc-cccc-cccccccccccd")
ROUND_ID = uuid.UUID("dddddddd-dddd-dddd-dddd-dddddddddddd")
ROUND_ID_2 = uuid.UUID("dddddddd-dddd-dddd-dddd-ddddddddddde")
VOTE_ID = uuid.UUID("eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee")
COMMENT_ID = uuid.UUID("ffffffff-ffff-ffff-ffff-ffffffffffff")

NOW = datetime(2026, 3, 8, 12, 0, 0, tzinfo=timezone.utc)
CLOSES_AT = NOW + timedelta(hours=3)


# ── Mock ClickHouse query result ─────────────────────────────────────

class MockQueryResult:
    """Mimics clickhouse_connect query result objects."""

    def __init__(
        self,
        column_names: list[str] | None = None,
        result_rows: list[list[Any]] | list[tuple[Any, ...]] | None = None,
    ):
        self.column_names = column_names or []
        self.result_rows = result_rows or []


# ── Build a test-only app (no lifespan / background tasks) ───────────

def _build_test_app(mock_ch_client: MagicMock) -> FastAPI:
    """Create a FastAPI app identical to the real one but with a no-op lifespan."""

    @asynccontextmanager
    async def _test_lifespan(app: FastAPI):
        app.state.ch_client = mock_ch_client
        yield

    from backend.routers import analytics, articles, auth, comments, settlement, summary, users, votes

    test_app = FastAPI(title="Truth Exchange API (test)", lifespan=_test_lifespan)
    test_app.include_router(auth.router)
    test_app.include_router(articles.router)
    test_app.include_router(analytics.router)
    test_app.include_router(comments.router)
    test_app.include_router(votes.router)
    test_app.include_router(settlement.router)
    test_app.include_router(summary.router)
    test_app.include_router(users.router)

    @test_app.get("/system/db-check")
    async def check_db():
        try:
            result = test_app.state.ch_client.query("SELECT version()")
            return {"status": "connected", "clickhouse_version": result.result_rows[0][0]}
        except Exception as e:
            return {"status": "error", "details": str(e)}

    return test_app


# ── Fixtures ─────────────────────────────────────────────────────────

@pytest.fixture()
def mock_ch_client():
    """Return a MagicMock that stands in for clickhouse_connect.driver.Client."""
    client = MagicMock()
    client.query.return_value = MockQueryResult()
    client.insert.return_value = None
    return client


@pytest.fixture()
def client(mock_ch_client):
    """FastAPI TestClient with the ClickHouse client mocked out."""
    test_app = _build_test_app(mock_ch_client)
    with TestClient(test_app, raise_server_exceptions=False) as c:
        yield c


@pytest.fixture()
def auth_header():
    """Return a valid Authorization header dict for USER_ID."""
    user = User(
        user_id=USER_ID,
        username="testuser",
        email="test@example.com",
        credits=100,
    )
    token = auth_service.create_jwt(user)
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def auth_header_user2():
    """Return a valid Authorization header dict for USER_ID_2."""
    user = User(
        user_id=USER_ID_2,
        username="testuser2",
        email="test2@example.com",
        credits=100,
    )
    token = auth_service.create_jwt(user)
    return {"Authorization": f"Bearer {token}"}


# ── Row builders ─────────────────────────────────────────────────────

USER_COLUMNS = [
    "user_id", "google_sub", "username", "email", "picture_url",
    "credits", "created_at", "updated_at",
]

def make_user_row(
    user_id=USER_ID, credits=100, username="testuser",
    email="test@example.com",
):
    return [user_id, "google-sub-123", username, email, None, credits, NOW, NOW]


ARTICLE_COLUMNS = [
    "article_id", "headline", "article_text", "article_url",
    "source_id", "is_synthetic", "published_date", "created_at", "updated_at",
]

def make_article_row(article_id=ARTICLE_ID, source_id=SOURCE_ID):
    return [
        article_id, "Test Headline", "Test article body text.",
        "https://example.com/article", source_id, False, NOW, NOW, NOW,
    ]


SOURCE_COLUMNS = [
    "source_id", "name", "domain", "logo_url", "is_credible",
    "community_credibility_pct", "total_rounds", "correctly_voted_rounds",
    "created_at", "updated_at",
]

def make_source_row(source_id=SOURCE_ID, is_credible=True):
    return [
        source_id, "Test Source", "example.com", None, is_credible,
        75.0, 10, 7, NOW, NOW,
    ]


ROUND_COLUMNS = [
    "round_id", "article_id", "opens_at", "closes_at",
    "status", "result", "total_credits_staked",
    "credible_credits", "not_credible_credits",
    "settled_at", "created_at", "updated_at",
]

def make_round_row(
    round_id=ROUND_ID, article_id=ARTICLE_ID, status="open",
    result=None, total_staked=0, credible_credits=0,
    not_credible_credits=0, settled_at=None,
):
    return [
        round_id, article_id, NOW, CLOSES_AT,
        status, result, total_staked,
        credible_credits, not_credible_credits,
        settled_at, NOW, NOW,
    ]


VOTE_COLUMNS = [
    "vote_id", "round_id", "article_id", "user_id",
    "vote_choice", "credits_staked", "payout_received",
    "is_correct", "voted_at", "updated_at",
]

def make_vote_row(
    vote_id=VOTE_ID, round_id=ROUND_ID, user_id=USER_ID,
    vote_choice="credible", credits_staked=10,
    payout_received=None, is_correct=None,
):
    return [
        vote_id, round_id, ARTICLE_ID, user_id,
        vote_choice, credits_staked, payout_received,
        is_correct, NOW, NOW,
    ]


COMMENT_COLUMNS = [
    "comment_id", "article_id", "user_id", "parent_comment_id",
    "content", "upvotes", "created_at", "updated_at",
]
