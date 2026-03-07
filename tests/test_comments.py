"""Tests for comment_service, SSEManager, and the comments router endpoints."""

from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.services import comment_service
from backend.services.sse_manager import SSEManager


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

ARTICLE_ID = uuid.UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
USER_ID = uuid.UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
COMMENT_ID = uuid.UUID("cccccccc-cccc-cccc-cccc-cccccccccccc")
PARENT_ID = uuid.UUID("dddddddd-dddd-dddd-dddd-dddddddddddd")
NOW = datetime(2026, 3, 8, 12, 0, 0, tzinfo=timezone.utc)


def _make_mock_client(
    query_rows: list[tuple] | None = None,
    user_rows: list[tuple] | None = None,
) -> MagicMock:
    """Create a mock ClickHouse client.

    *query_rows* is returned by default for any ``client.query()`` call.
    When *user_rows* is provided, ``client.query()`` returns *user_rows*
    (used for the username lookup in ``add_comment``).  For tests that
    need both a comments query AND a user lookup, use ``side_effect``
    directly on the returned mock.
    """
    client = MagicMock()

    if user_rows is not None:
        client.query.return_value = SimpleNamespace(result_rows=user_rows)
    else:
        client.query.return_value = SimpleNamespace(result_rows=query_rows or [])

    return client


# ---------------------------------------------------------------------------
# Unit tests — comment_service
# ---------------------------------------------------------------------------


class TestGetComments:
    def test_returns_empty_list_when_no_rows(self):
        client = _make_mock_client()
        result = comment_service.get_comments(client, ARTICLE_ID)
        assert result == []

    def test_returns_comments_list(self):
        rows = [
            (COMMENT_ID, ARTICLE_ID, USER_ID, "alice", None, "Great article!", 0, NOW),
        ]
        client = _make_mock_client(query_rows=rows)
        result = comment_service.get_comments(client, ARTICLE_ID)

        assert len(result) == 1
        c = result[0]
        assert c["comment_id"] == str(COMMENT_ID)
        assert c["article_id"] == str(ARTICLE_ID)
        assert c["user_id"] == str(USER_ID)
        assert c["username"] == "alice"
        assert c["parent_comment_id"] is None
        assert c["content"] == "Great article!"
        assert c["upvotes"] == 0
        assert c["created_at"] == NOW.isoformat()

    def test_threaded_comment_preserves_parent_id(self):
        rows = [
            (COMMENT_ID, ARTICLE_ID, USER_ID, "bob", PARENT_ID, "I agree", 0, NOW),
        ]
        client = _make_mock_client(query_rows=rows)
        result = comment_service.get_comments(client, ARTICLE_ID)
        assert result[0]["parent_comment_id"] == str(PARENT_ID)

    def test_uuid_values_returned_as_strings(self):
        rows = [
            (COMMENT_ID, ARTICLE_ID, USER_ID, "carol", None, "Hello", 0, NOW),
        ]
        client = _make_mock_client(query_rows=rows)
        result = comment_service.get_comments(client, ARTICLE_ID)
        c = result[0]
        assert isinstance(c["comment_id"], str)
        assert isinstance(c["article_id"], str)
        assert isinstance(c["user_id"], str)

    def test_query_uses_parameterised_article_id(self):
        client = _make_mock_client()
        comment_service.get_comments(client, ARTICLE_ID)
        _args, kwargs = client.query.call_args
        assert kwargs["parameters"]["article_id"] == str(ARTICLE_ID)

    def test_final_in_query(self):
        """comments is a ReplacingMergeTree — FINAL must appear."""
        client = _make_mock_client()
        comment_service.get_comments(client, ARTICLE_ID)
        query_str = client.query.call_args[0][0]
        assert "FINAL" in query_str

    def test_joins_users_for_username(self):
        """Query must JOIN against users to resolve username."""
        client = _make_mock_client()
        comment_service.get_comments(client, ARTICLE_ID)
        query_str = client.query.call_args[0][0]
        assert "users FINAL" in query_str


class TestAddComment:
    def test_inserts_and_returns_dict(self):
        client = _make_mock_client(user_rows=[("alice",)])
        result = comment_service.add_comment(
            client,
            article_id=ARTICLE_ID,
            user_id=USER_ID,
            content="Test comment",
        )

        client.insert.assert_called_once()
        assert result["article_id"] == str(ARTICLE_ID)
        assert result["user_id"] == str(USER_ID)
        assert result["username"] == "alice"
        assert result["content"] == "Test comment"
        assert result["upvotes"] == 0
        assert result["parent_comment_id"] is None
        assert "comment_id" in result
        assert "created_at" in result

    def test_threaded_comment_passes_parent_id(self):
        client = _make_mock_client(user_rows=[("bob",)])
        result = comment_service.add_comment(
            client,
            article_id=ARTICLE_ID,
            user_id=USER_ID,
            content="Reply",
            parent_comment_id=PARENT_ID,
        )
        assert result["parent_comment_id"] == str(PARENT_ID)

    def test_returned_dict_is_json_serializable(self):
        """The dict is used both as REST response and SSE payload — must be
        serializable without custom encoders."""
        import json

        client = _make_mock_client(user_rows=[("carol",)])
        result = comment_service.add_comment(
            client,
            article_id=ARTICLE_ID,
            user_id=USER_ID,
            content="Checking JSON",
        )
        # Should not raise
        json.dumps(result)

    def test_resolves_username_from_users_table(self):
        client = _make_mock_client(user_rows=[("dave",)])
        result = comment_service.add_comment(
            client,
            article_id=ARTICLE_ID,
            user_id=USER_ID,
            content="Hello",
        )
        assert result["username"] == "dave"
        # Second query call should be the user lookup
        assert client.query.call_count == 1
        query_str = client.query.call_args[0][0]
        assert "users FINAL" in query_str

    def test_missing_user_returns_empty_username(self):
        client = _make_mock_client(user_rows=[])
        result = comment_service.add_comment(
            client,
            article_id=ARTICLE_ID,
            user_id=USER_ID,
            content="Ghost",
        )
        assert result["username"] == ""


# ---------------------------------------------------------------------------
# Unit tests — SSEManager
# ---------------------------------------------------------------------------


class TestSSEManager:
    @pytest.mark.asyncio
    async def test_subscribe_and_publish(self):
        mgr = SSEManager()
        async with mgr.subscribe("art-1") as queue:
            await mgr.publish("art-1", {"msg": "hello"})
            data = queue.get_nowait()
            assert data == {"msg": "hello"}

    @pytest.mark.asyncio
    async def test_publish_to_wrong_channel_does_nothing(self):
        mgr = SSEManager()
        async with mgr.subscribe("art-1") as queue:
            await mgr.publish("art-999", {"msg": "nope"})
            assert queue.empty()

    @pytest.mark.asyncio
    async def test_multiple_subscribers_receive_same_message(self):
        mgr = SSEManager()
        async with mgr.subscribe("art-1") as q1, mgr.subscribe("art-1") as q2:
            await mgr.publish("art-1", {"msg": "broadcast"})
            assert q1.get_nowait() == {"msg": "broadcast"}
            assert q2.get_nowait() == {"msg": "broadcast"}

    @pytest.mark.asyncio
    async def test_unsubscribe_cleans_up_channel(self):
        mgr = SSEManager()
        async with mgr.subscribe("art-1"):
            assert "art-1" in mgr._channels
        # After exiting the context, the channel should be gone
        assert "art-1" not in mgr._channels

    @pytest.mark.asyncio
    async def test_publish_with_no_subscribers(self):
        mgr = SSEManager()
        # Should not raise
        await mgr.publish("art-1", {"msg": "nobody listening"})


# ---------------------------------------------------------------------------
# Router / integration tests
# ---------------------------------------------------------------------------


@pytest.fixture()
def test_client_with_mock(monkeypatch):
    mock_ch = _make_mock_client()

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


class TestCommentsEndpoints:
    def test_get_comments_returns_200(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(result_rows=[])

        resp = client.get(f"/articles/{ARTICLE_ID}/comments")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_get_comments_returns_data(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(
            result_rows=[
                (COMMENT_ID, ARTICLE_ID, USER_ID, "alice", None, "Hello!", 0, NOW),
            ]
        )

        resp = client.get(f"/articles/{ARTICLE_ID}/comments")
        assert resp.status_code == 200
        body = resp.json()
        assert len(body) == 1
        assert body[0]["username"] == "alice"
        assert body[0]["content"] == "Hello!"
        assert body[0]["upvotes"] == 0

    def test_post_comment_returns_201(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        # insert() is a no-op; query() for user lookup returns username
        mock_ch.query.return_value = SimpleNamespace(result_rows=[("alice",)])

        resp = client.post(
            f"/articles/{ARTICLE_ID}/comments",
            json={
                "user_id": str(USER_ID),
                "content": "New comment",
            },
        )
        assert resp.status_code == 201
        body = resp.json()
        assert body["username"] == "alice"
        assert body["content"] == "New comment"
        assert body["article_id"] == str(ARTICLE_ID)
        assert body["upvotes"] == 0
        mock_ch.insert.assert_called_once()

    def test_post_comment_with_parent_id(self, test_client_with_mock):
        client, mock_ch = test_client_with_mock
        mock_ch.query.return_value = SimpleNamespace(result_rows=[("bob",)])

        resp = client.post(
            f"/articles/{ARTICLE_ID}/comments",
            json={
                "user_id": str(USER_ID),
                "content": "Reply",
                "parent_comment_id": str(PARENT_ID),
            },
        )
        assert resp.status_code == 201
        assert resp.json()["parent_comment_id"] == str(PARENT_ID)

    def test_post_comment_empty_content_returns_422(self, test_client_with_mock):
        client, _mock_ch = test_client_with_mock

        resp = client.post(
            f"/articles/{ARTICLE_ID}/comments",
            json={
                "user_id": str(USER_ID),
                "content": "",
            },
        )
        assert resp.status_code == 422

    def test_invalid_uuid_returns_422(self, test_client_with_mock):
        client, _mock_ch = test_client_with_mock
        resp = client.get("/articles/not-a-uuid/comments")
        assert resp.status_code == 422
