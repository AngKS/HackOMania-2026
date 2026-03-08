"""Unit tests for vote_service business logic."""
from __future__ import annotations

import uuid

import pytest

from backend.services import vote_service

from .conftest import (
    MockQueryResult, ROUND_COLUMNS, ROUND_ID, ARTICLE_ID,
    USER_ID, USER_ID_2, VOTE_COLUMNS, USER_COLUMNS,
    make_round_row, make_vote_row, make_user_row, NOW,
)


class TestPlaceVoteValidation:
    def test_rejects_zero_credits(self, mock_ch_client):
        with pytest.raises(ValueError, match="credits_staked must be greater than 0"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 0)

    def test_rejects_negative_credits(self, mock_ch_client):
        with pytest.raises(ValueError, match="credits_staked must be greater than 0"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", -5)

    def test_rejects_invalid_vote_choice(self, mock_ch_client):
        with pytest.raises(ValueError, match="vote_choice must be"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "maybe", 10)

    def test_rejects_round_not_found(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        with pytest.raises(ValueError, match="Round not found"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 10)

    def test_rejects_closed_round(self, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row(status="closed")]),
        ]
        with pytest.raises(ValueError, match="not open"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 10)

    def test_rejects_duplicate_vote(self, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=[make_vote_row()]),
        ]
        with pytest.raises(ValueError, match="already voted"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 10)

    def test_rejects_user_not_found(self, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(),  # no existing vote
            MockQueryResult(),  # user not found
        ]
        with pytest.raises(ValueError, match="User not found"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 10)

    def test_rejects_insufficient_credits(self, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(),
            MockQueryResult(column_names=USER_COLUMNS, result_rows=[make_user_row(credits=5)]),
        ]
        with pytest.raises(ValueError, match="Insufficient credits"):
            vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 10)


class TestPlaceVoteSuccess:
    def _setup_success(self, mock_ch_client, credits=100):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row()]),
            MockQueryResult(),  # no existing vote
            MockQueryResult(column_names=USER_COLUMNS, result_rows=[make_user_row(credits=credits)]),
        ]

    def test_returns_correct_balance(self, mock_ch_client):
        self._setup_success(mock_ch_client, credits=100)
        result = vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 25)
        assert result["balance_after"] == 75

    def test_inserts_vote_and_transaction(self, mock_ch_client):
        self._setup_success(mock_ch_client)
        vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 10)
        # Should have called insert for: vote, vote_logs, user balance, credit_transaction, round update
        assert mock_ch_client.insert.call_count == 5

    def test_updates_round_totals(self, mock_ch_client):
        self._setup_success(mock_ch_client)
        vote_service.place_vote(mock_ch_client, USER_ID, ROUND_ID, "credible", 30)
        # Last insert should be round update
        round_insert = mock_ch_client.insert.call_args_list[-1]
        assert round_insert[0][0] == "rounds"  # table name
        round_data = round_insert[0][1][0]  # first row
        assert round_data[6] == 30  # total_credits_staked
        assert round_data[7] == 30  # credible_credits
        assert round_data[8] == 0   # not_credible_credits


class TestCreateRound:
    def test_rejects_when_active_round_exists(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ROUND_COLUMNS, result_rows=[make_round_row()],
        )
        with pytest.raises(ValueError, match="already active"):
            vote_service.create_round(mock_ch_client, ARTICLE_ID)

    def test_creates_round_when_none_active(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        result = vote_service.create_round(mock_ch_client, ARTICLE_ID)
        assert result["article_id"] == str(ARTICLE_ID)
        assert "round_id" in result
        mock_ch_client.insert.assert_called_once()


class TestGetRoundOdds:
    def test_equal_split(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "total_votes", "total_credits"],
            result_rows=[["credible", 5, 500], ["not_credible", 5, 500]],
        )
        odds = vote_service.get_round_odds(mock_ch_client, ROUND_ID)
        assert odds["credible_pct"] == 50.0
        assert odds["not_credible_pct"] == 50.0
        assert odds["total_credits"] == 1000

    def test_heavily_skewed(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "total_votes", "total_credits"],
            result_rows=[["credible", 9, 900], ["not_credible", 1, 100]],
        )
        odds = vote_service.get_round_odds(mock_ch_client, ROUND_ID)
        assert odds["credible_pct"] == 90.0
        assert odds["not_credible_pct"] == 10.0

    def test_all_credible(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=["vote_choice", "total_votes", "total_credits"],
            result_rows=[["credible", 10, 1000]],
        )
        odds = vote_service.get_round_odds(mock_ch_client, ROUND_ID)
        assert odds["credible_pct"] == 100.0
        assert odds["not_credible_pct"] == 0.0
        assert odds["not_credible_votes"] == 0

    def test_no_votes_defaults_50_50(self, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        odds = vote_service.get_round_odds(mock_ch_client, ROUND_ID)
        assert odds["credible_pct"] == 50.0
        assert odds["not_credible_pct"] == 50.0
        assert odds["total_credits"] == 0
        assert odds["total_votes"] == 0
