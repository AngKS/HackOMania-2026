from __future__ import annotations

from uuid import UUID

from clickhouse_connect.driver import Client

from ..schemas import User


def get_user_profile(client: Client, user_id: UUID) -> User | None:
    """Fetch a single user by user_id from ClickHouse."""
    result = client.query(
        "SELECT * FROM users FINAL WHERE user_id = {id:UUID}",
        parameters={"id": str(user_id)},
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    return User(**dict(zip(columns, result.result_rows[0])))


def get_user_transactions(client: Client, user_id: UUID) -> list[dict]:
    """Fetch all credit transactions for a user, newest first."""
    result = client.query(
        "SELECT * FROM credit_transactions "
        "WHERE user_id = {id:UUID} "
        "ORDER BY created_at DESC",
        parameters={"id": str(user_id)},
    )
    columns = result.column_names
    rows: list[dict] = []
    for row in result.result_rows:
        d = dict(zip(columns, row))
        for k, v in d.items():
            if isinstance(v, UUID):
                d[k] = str(v)
            elif hasattr(v, "isoformat"):
                d[k] = v.isoformat()
        rows.append(d)
    return rows


def get_user_stats(client: Client, user_id: UUID) -> dict:
    """Query settled votes to compute win/loss stats and win rate."""
    result = client.query(
        "SELECT "
        "  count() AS total_bets, "
        "  countIf(is_correct = 1) AS wins, "
        "  countIf(is_correct = 0) AS losses, "
        "  sum(credits_staked) AS total_staked, "
        "  sumIf(payout_received, is_correct = 1) AS total_earned "
        "FROM votes FINAL "
        "WHERE user_id = {id:UUID} AND is_correct IS NOT NULL",
        parameters={"id": str(user_id)},
    )
    row = result.result_rows[0]
    total_bets = int(row[0])
    wins = int(row[1])
    losses = int(row[2])
    total_staked = int(row[3]) if row[3] is not None else 0
    total_earned = int(row[4]) if row[4] is not None else 0
    win_rate = round(wins / total_bets * 100, 1) if total_bets > 0 else 0.0

    return {
        "win_rate": win_rate,
        "total_bets": total_bets,
        "wins": wins,
        "losses": losses,
        "total_staked": total_staked,
        "total_earned": total_earned,
    }
