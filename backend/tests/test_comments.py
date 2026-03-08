"""Tests for comment endpoints."""
from __future__ import annotations

import uuid

import pytest

from .conftest import (
    MockQueryResult, ARTICLE_ID, USER_ID, COMMENT_ID, NOW,
)


class TestListComments:
    def test_returns_comments(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=[
                "comment_id", "article_id", "user_id", "username", "bot_profile_key",
                "parent_comment_id", "content", "upvotes", "created_at",
            ],
            result_rows=[
                [COMMENT_ID, ARTICLE_ID, USER_ID, "testuser", None, None, "Great article!", 5, NOW],
            ],
        )
        resp = client.get(f"/articles/{ARTICLE_ID}/comments")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 1
        assert data[0]["content"] == "Great article!"
        assert data[0]["username"] == "testuser"
        assert data[0]["actor_type"] == "human"
        assert data[0]["is_bot"] is False
        assert data[0]["upvotes"] == 5

    def test_returns_empty_list_for_no_comments(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get(f"/articles/{ARTICLE_ID}/comments")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_threaded_comments_have_parent_id(self, client, mock_ch_client):
        parent_id = uuid.uuid4()
        child_id = uuid.uuid4()
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=[
                "comment_id", "article_id", "user_id", "username", "bot_profile_key",
                "parent_comment_id", "content", "upvotes", "created_at",
            ],
            result_rows=[
                [parent_id, ARTICLE_ID, USER_ID, "user1", None, None, "Parent", 0, NOW],
                [child_id, ARTICLE_ID, USER_ID, "user2", None, parent_id, "Reply", 0, NOW],
            ],
        )
        resp = client.get(f"/articles/{ARTICLE_ID}/comments")
        data = resp.json()
        assert data[0]["parent_comment_id"] is None
        assert data[1]["parent_comment_id"] == str(parent_id)


class TestCreateComment:
    def test_create_comment_success(self, client, mock_ch_client):
        # insert succeeds, then actor query
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["username", "profile_key"],
            result_rows=[["testuser", None]],
        )
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
            "content": "This is a test comment.",
        })
        assert resp.status_code == 201
        data = resp.json()
        assert data["content"] == "This is a test comment."
        assert data["username"] == "testuser"
        assert data["actor_type"] == "human"
        assert data["is_bot"] is False
        assert data["upvotes"] == 0
        assert data["parent_comment_id"] is None

    def test_create_reply_comment(self, client, mock_ch_client):
        parent_id = uuid.uuid4()
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=["article_id"], result_rows=[[ARTICLE_ID]]),
            MockQueryResult(column_names=["username", "profile_key"], result_rows=[["testuser", None]]),
        ]
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
            "content": "This is a reply.",
            "parent_comment_id": str(parent_id),
        })
        assert resp.status_code == 201
        assert resp.json()["parent_comment_id"] == str(parent_id)

    def test_empty_content_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
            "content": "",
        })
        assert resp.status_code == 422

    def test_content_too_long_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
            "content": "x" * 5001,
        })
        assert resp.status_code == 422

    def test_content_at_max_length_succeeds(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["username", "profile_key"], result_rows=[["testuser", None]],
        )
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
            "content": "x" * 5000,
        })
        assert resp.status_code == 201

    def test_missing_user_id_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "content": "Hello",
        })
        assert resp.status_code == 422

    def test_missing_content_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
        })
        assert resp.status_code == 422

    def test_unknown_user_gets_empty_username(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.post(f"/articles/{ARTICLE_ID}/comments", json={
            "user_id": str(USER_ID),
            "content": "Anonymous thought.",
        })
        assert resp.status_code == 201
        assert resp.json()["username"] == ""
        assert resp.json()["actor_type"] == "human"
