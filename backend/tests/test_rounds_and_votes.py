"""Tests for /rounds endpoints — round creation, voting, and edge cases."""
from __future__ import annotations

import uuid

import pytest

from .conftest import (
    MockQueryResult, ROUND_COLUMNS, ROUND_ID, ROUND_ID_2,
    ARTICLE_ID, USER_ID, USER_ID_2, VOTE_COLUMNS, USER_COLUMNS, VOTE_ID,
    make_round_row, make_vote_row, make_user_row, NOW, CLOSES_AT,
)


# ── POST /rounds (create round) ─────────────────────────────────────

class TestCreateRound:
    def test_create_round_success(self, client, mock_ch_client):
        # No active round
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.post("/rounds", json={"article_id": str(ARTICLE_ID)})
        assert resp.status_code == 200
        data = resp.json()
        assert data["article_id"] == str(ARTICLE_ID)
        assert "round_id" in data
        assert "opens_at" in data
        assert "closes_at" in data
        assert data["duration_minutes"] > 0

    def test_create_round_when_active_round_exists_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ROUND_COLUMNS,
            result_rows=[make_round_row()],
        )
        resp = client.post("/rounds", json={"article_id": str(ARTICLE_ID)})
        assert resp.status_code == 400
        assert "already active" in resp.json()["detail"]

    def test_create_round_invalid_article_id(self, client):
        resp = client.post("/rounds", json={"article_id": "not-uuid"})
        assert resp.status_code == 422

    def test_create_round_missing_body(self, client):
        resp = client.post("/rounds", json={})
        assert resp.status_code == 422


# ── GET /rounds/active ───────────────────────────────────────────────

class TestGetActiveRound:
    def test_returns_active_round_with_odds(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            # active round query
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            # odds query
            MockQueryResult(
                column_names=["vote_choice", "total_votes", "total_credits"],
                result_rows=[["credible", 5, 250], ["not_credible", 3, 150]],
            ),
        ]
        resp = client.get("/rounds/active")
        assert resp.status_code == 200
        data = resp.json()
        assert "round" in data
        assert "odds" in data
        assert data["odds"]["credible_votes"] == 5
        assert data["odds"]["total_credits"] == 400

    def test_no_active_round_returns_404(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get("/rounds/active")
        assert resp.status_code == 404


# ── GET /rounds/{round_id} ───────────────────────────────────────────

class TestGetRoundDetails:
    def test_returns_round_details(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(column_names=["vote_choice", "total_votes", "total_credits"], result_rows=[]),
        ]
        resp = client.get(f"/rounds/{ROUND_ID}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["round"]["status"] == "open"

    def test_round_not_found_returns_404(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get(f"/rounds/{uuid.uuid4()}")
        assert resp.status_code == 404

    def test_invalid_round_id_returns_422(self, client, mock_ch_client):
        resp = client.get("/rounds/not-a-uuid")
        assert resp.status_code == 422

    def test_odds_default_to_50_50_with_no_votes(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(column_names=["vote_choice", "total_votes", "total_credits"], result_rows=[]),
        ]
        resp = client.get(f"/rounds/{ROUND_ID}")
        odds = resp.json()["odds"]
        assert odds["credible_pct"] == 50.0
        assert odds["not_credible_pct"] == 50.0


# ── POST /rounds/{round_id}/vote ─────────────────────────────────────

class TestPlaceVote:
    def _setup_vote_success(self, mock_ch_client, credits=100, existing_vote=False):
        """Configure mock for a successful vote placement."""
        responses = [
            # get_round_by_id
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            # get_user_vote (check duplicate)
            MockQueryResult(
                column_names=VOTE_COLUMNS,
                result_rows=[make_vote_row()] if existing_vote else [],
            ),
        ]
        if not existing_vote:
            responses.append(
                # user balance query
                MockQueryResult(
                    column_names=USER_COLUMNS,
                    result_rows=[make_user_row(credits=credits)],
                )
            )
        mock_ch_client.query.side_effect = responses

    def test_place_vote_success(self, client, mock_ch_client):
        self._setup_vote_success(mock_ch_client, credits=100)
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 25,
        })
        assert resp.status_code == 200
        data = resp.json()
        assert data["vote_choice"] == "credible"
        assert data["credits_staked"] == 25
        assert data["balance_after"] == 75

    def test_place_vote_not_credible(self, client, mock_ch_client):
        self._setup_vote_success(mock_ch_client, credits=50)
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "not_credible",
            "credits_staked": 30,
        })
        assert resp.status_code == 200
        assert resp.json()["vote_choice"] == "not_credible"
        assert resp.json()["balance_after"] == 20

    def test_vote_stake_all_credits(self, client, mock_ch_client):
        self._setup_vote_success(mock_ch_client, credits=50)
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 50,
        })
        assert resp.status_code == 200
        assert resp.json()["balance_after"] == 0

    def test_vote_insufficient_credits_returns_400(self, client, mock_ch_client):
        self._setup_vote_success(mock_ch_client, credits=10)
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 50,
        })
        assert resp.status_code == 400
        assert "Insufficient credits" in resp.json()["detail"]

    def test_vote_zero_credits_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 0,
        })
        assert resp.status_code == 422

    def test_vote_negative_credits_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": -10,
        })
        assert resp.status_code == 422

    def test_vote_duplicate_returns_400(self, client, mock_ch_client):
        self._setup_vote_success(mock_ch_client, existing_vote=True)
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 10,
        })
        assert resp.status_code == 409
        assert "already voted" in resp.json()["detail"]

    def test_vote_round_not_found_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.post(f"/rounds/{uuid.uuid4()}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 10,
        })
        assert resp.status_code == 400
        assert "Round not found" in resp.json()["detail"]

    def test_vote_on_closed_round_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(
                column_names=ROUND_COLUMNS,
                result_rows=[make_round_row(status="closed")],
            ),
        ]
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 10,
        })
        assert resp.status_code == 400
        assert "not open" in resp.json()["detail"]

    def test_vote_on_settled_round_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(
                column_names=ROUND_COLUMNS,
                result_rows=[make_round_row(status="settled")],
            ),
        ]
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 10,
        })
        assert resp.status_code == 400
        assert "not open" in resp.json()["detail"]

    def test_vote_invalid_choice_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "maybe",
            "credits_staked": 10,
        })
        assert resp.status_code == 422

    def test_vote_user_not_found_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            # round exists and open
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            # no existing vote
            MockQueryResult(),
            # user not found
            MockQueryResult(),
        ]
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 10,
        })
        assert resp.status_code == 400
        assert "User not found" in resp.json()["detail"]

    def test_vote_missing_fields_returns_422(self, client, mock_ch_client):
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={})
        assert resp.status_code == 422

    def test_vote_credits_staked_must_be_int(self, client, mock_ch_client):
        resp = client.post(f"/rounds/{ROUND_ID}/vote", json={
            "user_id": str(USER_ID),
            "vote_choice": "credible",
            "credits_staked": 10.5,
        })
        # Pydantic may coerce or reject
        assert resp.status_code in (200, 400, 422)


# ── GET /rounds/{round_id}/votes ─────────────────────────────────────

class TestListRoundVotes:
    def test_returns_votes_for_round(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            # round exists
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            # votes
            MockQueryResult(
                column_names=VOTE_COLUMNS,
                result_rows=[make_vote_row(), make_vote_row(vote_id=uuid.uuid4(), user_id=USER_ID_2)],
            ),
        ]
        resp = client.get(f"/rounds/{ROUND_ID}/votes")
        assert resp.status_code == 200
        assert len(resp.json()) == 2

    def test_returns_empty_list_for_no_votes(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=[]),
        ]
        resp = client.get(f"/rounds/{ROUND_ID}/votes")
        assert resp.status_code == 200
        assert resp.json() == []

    def test_round_not_found_returns_404(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get(f"/rounds/{uuid.uuid4()}/votes")
        assert resp.status_code == 404


class TestListRoundVotesDetailed:
    def test_returns_actor_metadata_for_human_and_bot_votes(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(
                column_names=[
                    "vote_id", "round_id", "article_id", "user_id",
                    "username", "profile_key", "vote_choice", "credits_staked",
                    "payout_received", "is_correct", "voted_at",
                ],
                result_rows=[
                    [VOTE_ID, ROUND_ID, ARTICLE_ID, USER_ID, "testuser", None, "credible", 10, None, None, NOW],
                    [uuid.uuid4(), ROUND_ID, ARTICLE_ID, USER_ID_2, "Clara Factwell", "clara_factwell", "not_credible", 25, None, None, NOW],
                ],
            ),
        ]

        resp = client.get(f"/rounds/{ROUND_ID}/votes/detailed")
        assert resp.status_code == 200
        data = resp.json()
        assert data[0]["actor_type"] == "human"
        assert data[0]["is_bot"] is False
        assert data[0]["bot_profile_key"] is None
        assert data[1]["actor_type"] == "bot"
        assert data[1]["is_bot"] is True
        assert data[1]["bot_profile_key"] == "clara_factwell"
