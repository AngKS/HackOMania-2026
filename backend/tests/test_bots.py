from __future__ import annotations

import uuid

from backend.bots import bot_service
from backend.bots.profiles import BotProfile

from .conftest import MockQueryResult, NOW


TEST_PROFILE = BotProfile(
    name="Clara Factwell",
    email="clara.factwell@truthstake.bot",
    persona="Fact checker",
    risk_level="low",
    stake_min=5,
    stake_max=15,
    participation_rate=0.9,
    llm_provider="openai",
    model="gpt-4o-mini",
    comment_style="measured",
    comment_susceptibility=0.2,
)


class TestEnsureBotUsers:
    def test_creates_linked_user_and_bot_rows(self, mock_ch_client, monkeypatch):
        monkeypatch.setattr(bot_service, "BOT_PROFILES", [TEST_PROFILE])
        mock_ch_client.query.side_effect = [
            MockQueryResult(),  # no user row
            MockQueryResult(),  # no bot metadata row
        ]

        bots = bot_service.ensure_bot_users(mock_ch_client)

        assert len(bots) == 1
        inserted_tables = [call.args[0] for call in mock_ch_client.insert.call_args_list]
        assert inserted_tables == ["users", "bots", "credit_transactions"]

    def test_existing_user_is_backfilled_into_bots_table(self, mock_ch_client, monkeypatch):
        monkeypatch.setattr(bot_service, "BOT_PROFILES", [TEST_PROFILE])
        user_id = uuid.uuid5(uuid.NAMESPACE_URL, TEST_PROFILE.email)
        mock_ch_client.query.side_effect = [
            MockQueryResult(column_names=["credits"], result_rows=[[88]]),
            MockQueryResult(column_names=["created_at", "last_action_at"], result_rows=[[NOW, None]]),
        ]

        bots = bot_service.ensure_bot_users(mock_ch_client)

        assert len(bots) == 1
        assert bots[0].user_id == user_id
        inserted_tables = [call.args[0] for call in mock_ch_client.insert.call_args_list]
        assert inserted_tables == ["bots"]


class TestBackfillBotMetadata:
    def test_backfills_existing_bot_shaped_users(self, mock_ch_client):
        user_id = uuid.uuid5(uuid.NAMESPACE_URL, TEST_PROFILE.email)
        mock_ch_client.query.side_effect = [
            MockQueryResult(
                column_names=["user_id", "email", "username"],
                result_rows=[[user_id, TEST_PROFILE.email, TEST_PROFILE.name]],
            ),
            MockQueryResult(),  # no bot metadata row yet
        ]

        count = bot_service.backfill_bot_metadata(mock_ch_client)

        assert count == 1
        assert mock_ch_client.insert.call_args[0][0] == "bots"
