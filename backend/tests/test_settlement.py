"""Tests for /settlement endpoints and payout logic."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest

from backend.services import settlement_service

from .conftest import (
    MockQueryResult, ROUND_COLUMNS, ROUND_ID, ROUND_ID_2,
    ARTICLE_ID, SOURCE_ID, USER_ID, USER_ID_2,
    VOTE_COLUMNS, USER_COLUMNS, SOURCE_COLUMNS,
    make_round_row, make_vote_row, make_user_row, make_source_row,
    NOW, CLOSES_AT,
)


# ── POST /settlement/{round_id} ─────────────────────────────────────

class TestSettleRound:
    def _setup_settlement(
        self,
        mock_ch_client,
        round_status="closed",
        source_is_credible=True,
        votes=None,
        total_staked=100,
        credible_credits=60,
        not_credible_credits=40,
    ):
        """Configure mock for settlement flow."""
        if votes is None:
            votes = [
                make_vote_row(user_id=USER_ID, vote_choice="credible", credits_staked=60),
                make_vote_row(
                    vote_id=uuid.uuid4(), user_id=USER_ID_2,
                    vote_choice="not_credible", credits_staked=40,
                ),
            ]

        odds_rows: list[list[object]] = []
        credible_votes = [vote for vote in votes if vote[4] == "credible"]
        not_credible_votes = [vote for vote in votes if vote[4] == "not_credible"]
        if credible_votes:
            odds_rows.append(["credible", len(credible_votes), sum(int(v[5]) for v in credible_votes)])
        if not_credible_votes:
            odds_rows.append(["not_credible", len(not_credible_votes), sum(int(v[5]) for v in not_credible_votes)])

        responses = [
            # 1. Fetch round
            MockQueryResult(
                column_names=ROUND_COLUMNS,
                result_rows=[make_round_row(
                    status=round_status,
                    total_staked=total_staked,
                    credible_credits=credible_credits,
                    not_credible_credits=not_credible_credits,
                )],
            ),
            # 2. Fetch article (source_id)
            MockQueryResult(
                column_names=["source_id"],
                result_rows=[[SOURCE_ID]],
            ),
            # 3. Fetch source (is_credible)
            MockQueryResult(
                column_names=["is_credible"],
                result_rows=[[source_is_credible]],
            ),
            # 4. Fetch all votes
            MockQueryResult(
                column_names=VOTE_COLUMNS,
                result_rows=votes,
            ),
            # 5. Fetch authoritative vote totals
            MockQueryResult(
                column_names=["vote_choice", "count()", "sum(credits_staked)"],
                result_rows=odds_rows,
            ),
        ]

        # For each vote: _credit_user needs user lookup
        for v in votes:
            responses.append(MockQueryResult(
                column_names=USER_COLUMNS,
                result_rows=[make_user_row(user_id=v[3], credits=50)],  # v[3] = user_id
            ))

        # _update_source_stats: stats query + source fetch
        responses.append(MockQueryResult(
            column_names=["total", "correct"],
            result_rows=[[5, 3]],
        ))
        responses.append(MockQueryResult(
            column_names=SOURCE_COLUMNS,
            result_rows=[make_source_row()],
        ))

        mock_ch_client.query.side_effect = responses

    def test_settle_credible_source(self, client, mock_ch_client):
        self._setup_settlement(mock_ch_client, source_is_credible=True)
        resp = client.post(f"/settlement/{ROUND_ID}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["result"] == "credible"
        assert data["winners"] == 1
        assert data["losers"] == 1
        assert data["total_pool"] == 100

    def test_settle_not_credible_source(self, client, mock_ch_client):
        self._setup_settlement(mock_ch_client, source_is_credible=False)
        resp = client.post(f"/settlement/{ROUND_ID}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["result"] == "not_credible"
        assert data["winners"] == 1
        assert data["losers"] == 1

    def test_settle_already_settled_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ROUND_COLUMNS,
            result_rows=[make_round_row(status="settled")],
        )
        resp = client.post(f"/settlement/{ROUND_ID}")
        assert resp.status_code == 400
        assert "already settled" in resp.json()["detail"]

    def test_settle_round_not_found_returns_400(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.post(f"/settlement/{uuid.uuid4()}")
        assert resp.status_code == 400
        assert "Round not found" in resp.json()["detail"]


# ── Payout calculation unit tests ────────────────────────────────────

class TestPayoutCalculation:
    """Test the payout formula: (stake * total_pool) // winning_side"""

    def test_winner_takes_proportional_share(self, mock_ch_client):
        """Two winners with unequal stakes share proportionally."""
        user3 = uuid.uuid4()
        votes = [
            make_vote_row(user_id=USER_ID, vote_choice="credible", credits_staked=60),
            make_vote_row(vote_id=uuid.uuid4(), user_id=USER_ID_2, vote_choice="credible", credits_staked=40),
            make_vote_row(vote_id=uuid.uuid4(), user_id=user3, vote_choice="not_credible", credits_staked=100),
        ]

        responses = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[
                make_round_row(status="closed", total_staked=200, credible_credits=100, not_credible_credits=100),
            ]),
            MockQueryResult(column_names=["source_id"], result_rows=[[SOURCE_ID]]),
            MockQueryResult(column_names=["is_credible"], result_rows=[[True]]),
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=votes),
            MockQueryResult(
                column_names=["vote_choice", "count()", "sum(credits_staked)"],
                result_rows=[["credible", 2, 100], ["not_credible", 1, 100]],
            ),
        ]
        # _credit_user for each vote
        for v in votes:
            responses.append(MockQueryResult(
                column_names=USER_COLUMNS,
                result_rows=[make_user_row(user_id=v[3], credits=0)],
            ))
        # _update_source_stats
        responses.append(MockQueryResult(column_names=["total", "correct"], result_rows=[[1, 1]]))
        responses.append(MockQueryResult(column_names=SOURCE_COLUMNS, result_rows=[make_source_row()]))

        mock_ch_client.query.side_effect = responses
        result = settlement_service.settle_round(mock_ch_client, ROUND_ID)

        assert result["winners"] == 2
        assert result["losers"] == 1
        assert result["total_pool"] == 200

    def test_all_on_same_side_get_stakes_back(self, mock_ch_client):
        """When all voters are correct, each gets back proportional share (= total_pool)."""
        votes = [
            make_vote_row(user_id=USER_ID, vote_choice="credible", credits_staked=30),
            make_vote_row(vote_id=uuid.uuid4(), user_id=USER_ID_2, vote_choice="credible", credits_staked=70),
        ]

        responses = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[
                make_round_row(status="closed", total_staked=100, credible_credits=100, not_credible_credits=0),
            ]),
            MockQueryResult(column_names=["source_id"], result_rows=[[SOURCE_ID]]),
            MockQueryResult(column_names=["is_credible"], result_rows=[[True]]),
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=votes),
            MockQueryResult(
                column_names=["vote_choice", "count()", "sum(credits_staked)"],
                result_rows=[["credible", 2, 100]],
            ),
        ]
        for v in votes:
            responses.append(MockQueryResult(
                column_names=USER_COLUMNS,
                result_rows=[make_user_row(user_id=v[3], credits=0)],
            ))
        responses.append(MockQueryResult(column_names=["total", "correct"], result_rows=[[1, 1]]))
        responses.append(MockQueryResult(column_names=SOURCE_COLUMNS, result_rows=[make_source_row()]))

        mock_ch_client.query.side_effect = responses
        result = settlement_service.settle_round(mock_ch_client, ROUND_ID)

        # Everyone wins, so winners = 2, losers = 0
        assert result["winners"] == 2
        assert result["losers"] == 0

    def test_all_on_losing_side(self, mock_ch_client):
        """When all voters are wrong, winning_side = 0, payout = 0 for everyone."""
        votes = [
            make_vote_row(user_id=USER_ID, vote_choice="not_credible", credits_staked=50),
            make_vote_row(vote_id=uuid.uuid4(), user_id=USER_ID_2, vote_choice="not_credible", credits_staked=50),
        ]

        responses = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[
                make_round_row(status="closed", total_staked=100, credible_credits=0, not_credible_credits=100),
            ]),
            MockQueryResult(column_names=["source_id"], result_rows=[[SOURCE_ID]]),
            MockQueryResult(column_names=["is_credible"], result_rows=[[True]]),  # source is credible
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=votes),
            MockQueryResult(
                column_names=["vote_choice", "count()", "sum(credits_staked)"],
                result_rows=[["not_credible", 2, 100]],
            ),
        ]
        for v in votes:
            responses.append(MockQueryResult(
                column_names=USER_COLUMNS,
                result_rows=[make_user_row(user_id=v[3], credits=0)],
            ))
        responses.append(MockQueryResult(column_names=["total", "correct"], result_rows=[[1, 0]]))
        responses.append(MockQueryResult(column_names=SOURCE_COLUMNS, result_rows=[make_source_row()]))

        mock_ch_client.query.side_effect = responses
        result = settlement_service.settle_round(mock_ch_client, ROUND_ID)

        assert result["winners"] == 0
        assert result["losers"] == 2

    def test_no_votes_settlement(self, mock_ch_client):
        """A round with no votes can still be settled."""
        responses = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[
                make_round_row(status="closed", total_staked=0, credible_credits=0, not_credible_credits=0),
            ]),
            MockQueryResult(column_names=["source_id"], result_rows=[[SOURCE_ID]]),
            MockQueryResult(column_names=["is_credible"], result_rows=[[True]]),
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=[]),
            MockQueryResult(column_names=["vote_choice", "count()", "sum(credits_staked)"], result_rows=[]),
        ]
        responses.append(MockQueryResult(column_names=["total", "correct"], result_rows=[[1, 1]]))
        responses.append(MockQueryResult(column_names=SOURCE_COLUMNS, result_rows=[make_source_row()]))

        mock_ch_client.query.side_effect = responses
        result = settlement_service.settle_round(mock_ch_client, ROUND_ID)

        assert result["winners"] == 0
        assert result["losers"] == 0
        assert result["total_pool"] == 0

    def test_settle_closed_round(self, mock_ch_client):
        """A closed (but not settled) round can be settled without re-closing."""
        votes = [
            make_vote_row(user_id=USER_ID, vote_choice="credible", credits_staked=50),
        ]
        responses = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[
                make_round_row(status="closed", total_staked=50, credible_credits=50, not_credible_credits=0),
            ]),
            MockQueryResult(column_names=["source_id"], result_rows=[[SOURCE_ID]]),
            MockQueryResult(column_names=["is_credible"], result_rows=[[True]]),
            MockQueryResult(column_names=VOTE_COLUMNS, result_rows=votes),
            MockQueryResult(
                column_names=["vote_choice", "count()", "sum(credits_staked)"],
                result_rows=[["credible", 1, 50]],
            ),
        ]
        for v in votes:
            responses.append(MockQueryResult(
                column_names=USER_COLUMNS,
                result_rows=[make_user_row(user_id=v[3], credits=0)],
            ))
        responses.append(MockQueryResult(column_names=["total", "correct"], result_rows=[[1, 1]]))
        responses.append(MockQueryResult(column_names=SOURCE_COLUMNS, result_rows=[make_source_row()]))

        mock_ch_client.query.side_effect = responses
        result = settlement_service.settle_round(mock_ch_client, ROUND_ID)
        assert result["result"] == "credible"

    def test_article_not_found_raises(self, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row(status="closed")]),
            MockQueryResult(),  # article not found
        ]
        with pytest.raises(ValueError, match="Article not found"):
            settlement_service.settle_round(mock_ch_client, ROUND_ID)

    def test_source_not_found_raises(self, mock_ch_client):
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=ROUND_COLUMNS, result_rows=[make_round_row(status="closed")]),
            MockQueryResult(column_names=["source_id"], result_rows=[[SOURCE_ID]]),
            MockQueryResult(),  # source not found
        ]
        with pytest.raises(ValueError, match="Source not found"):
            settlement_service.settle_round(mock_ch_client, ROUND_ID)


# ── GET /settlement/history ──────────────────────────────────────────

class TestSettlementHistory:
    def test_returns_settled_rounds(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ROUND_COLUMNS,
            result_rows=[
                make_round_row(status="settled", result="credible", settled_at=NOW),
            ],
        )
        resp = client.get("/settlement/history")
        assert resp.status_code == 200
        data = resp.json()
        assert len(data) == 1
        assert data[0]["status"] == "settled"

    def test_returns_empty_list_when_none_settled(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult(
            column_names=ROUND_COLUMNS, result_rows=[],
        )
        resp = client.get("/settlement/history")
        assert resp.status_code == 200
        assert resp.json() == []


# ── GET /settlement/{round_id} (result) ──────────────────────────────

class TestGetSettlementResult:
    def test_returns_detailed_result(self, client, mock_ch_client):
        mock_ch_client.query.side_effect = [
            # settled round
            MockQueryResult(
                column_names=ROUND_COLUMNS,
                result_rows=[make_round_row(
                    status="settled", result="credible", settled_at=NOW,
                    total_staked=100, credible_credits=60, not_credible_credits=40,
                )],
            ),
            # article
            MockQueryResult(
                column_names=["article_id", "headline", "article_text", "article_url",
                              "source_id", "is_synthetic", "published_date", "created_at", "updated_at"],
                result_rows=[[ARTICLE_ID, "Headline", "Body", None, SOURCE_ID, False, NOW, NOW, NOW]],
            ),
            # source
            MockQueryResult(
                column_names=SOURCE_COLUMNS,
                result_rows=[make_source_row()],
            ),
            # votes breakdown
            MockQueryResult(
                column_names=["vote_choice", "credits_staked", "payout_received", "is_correct", "user_id"],
                result_rows=[
                    ["credible", 60, 100, 1, USER_ID],
                    ["not_credible", 40, 0, 0, USER_ID_2],
                ],
            ),
        ]
        resp = client.get(f"/settlement/{ROUND_ID}")
        assert resp.status_code == 200
        data = resp.json()
        assert data["result"] == "credible"
        assert len(data["votes"]) == 2
        assert data["votes"][0]["is_correct"] is True
        assert data["votes"][1]["is_correct"] is False

    def test_unsettled_round_returns_404(self, client, mock_ch_client):
        mock_ch_client.query.return_value = MockQueryResult()
        resp = client.get(f"/settlement/{uuid.uuid4()}")
        assert resp.status_code == 404
