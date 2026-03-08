from __future__ import annotations

from uuid import UUID

from clickhouse_connect.driver import Client


def actor_join_sql(subject_alias: str, user_alias: str = "u", bot_alias: str = "b") -> str:
    return (
        f"LEFT ANY JOIN (SELECT user_id, username FROM users FINAL) AS {user_alias} "
        f"ON {subject_alias}.user_id = {user_alias}.user_id "
        f"LEFT ANY JOIN "
        f"(SELECT user_id, profile_key FROM bots FINAL WHERE is_active = 1) AS {bot_alias} "
        f"ON {subject_alias}.user_id = {bot_alias}.user_id"
    )


def actor_select_sql(user_alias: str = "u", bot_alias: str = "b") -> str:
    return f"{user_alias}.username, {bot_alias}.profile_key"


def build_actor_summary(username: str | None, bot_profile_key: str | None) -> dict:
    is_bot = bool(bot_profile_key)
    return {
        "username": username or "",
        "actor_type": "bot" if is_bot else "human",
        "is_bot": is_bot,
        "bot_profile_key": bot_profile_key,
    }


def get_actor_summary(client: Client, user_id: UUID) -> dict:
    result = client.query(
        "SELECT u.username, b.profile_key "
        "FROM (SELECT {user_id:UUID} AS user_id) AS subject "
        f"{actor_join_sql('subject')} "
        "LIMIT 1",
        parameters={"user_id": str(user_id)},
    )
    if not result.result_rows:
        return build_actor_summary("", None)
    username, bot_profile_key = result.result_rows[0]
    return build_actor_summary(username, bot_profile_key)
