from __future__ import annotations

from datetime import date
from uuid import UUID

from clickhouse_connect.driver import Client


def get_daily_summary(client: Client, day: date) -> dict:
    day_str = day.isoformat()

    # From mv_daily_activity_store (auto-aggregated from vote_logs)
    mv_result = client.query(
        "SELECT sum(total_votes), sum(unique_voters), sum(total_credits) "
        "FROM mv_daily_activity_store WHERE day = {d:Date}",
        parameters={"d": day_str},
    )
    total_votes = 0
    unique_voters = 0
    total_credits = 0
    if mv_result.result_rows and mv_result.result_rows[0][0]:
        total_votes = int(mv_result.result_rows[0][0])
        unique_voters = int(mv_result.result_rows[0][1])
        total_credits = int(mv_result.result_rows[0][2])

    # Rounds settled that day
    rounds_result = client.query(
        "SELECT count() FROM rounds FINAL "
        "WHERE status = 'settled' AND toDate(settled_at) = {d:Date}",
        parameters={"d": day_str},
    )
    rounds_settled = int(rounds_result.result_rows[0][0]) if rounds_result.result_rows else 0

    # Vote split for the day
    split_result = client.query(
        "SELECT vote_choice, count(), sum(credits_staked) "
        "FROM vote_logs WHERE toDate(voted_at) = {d:Date} "
        "GROUP BY vote_choice",
        parameters={"d": day_str},
    )
    credible_votes = 0
    not_credible_votes = 0
    credible_credits = 0
    not_credible_credits = 0
    for row in split_result.result_rows:
        if row[0] == "credible":
            credible_votes = int(row[1])
            credible_credits = int(row[2])
        elif row[0] == "not_credible":
            not_credible_votes = int(row[1])
            not_credible_credits = int(row[2])

    return {
        "date": day_str,
        "rounds_settled": rounds_settled,
        "total_votes": total_votes,
        "unique_voters": unique_voters,
        "total_credits_staked": total_credits,
        "credible_votes": credible_votes,
        "not_credible_votes": not_credible_votes,
        "credible_credits": credible_credits,
        "not_credible_credits": not_credible_credits,
    }


def get_user_daily_summary(client: Client, user_id: UUID, day: date) -> dict:
    day_str = day.isoformat()

    # User's votes that day
    votes_result = client.query(
        "SELECT vote_choice, credits_staked, payout_received, is_correct "
        "FROM votes FINAL "
        "WHERE user_id = {uid:UUID} AND toDate(voted_at) = {d:Date}",
        parameters={"uid": str(user_id), "d": day_str},
    )

    rounds_participated = len(votes_result.result_rows)
    wins = 0
    losses = 0
    total_staked = 0
    total_earned = 0

    for row in votes_result.result_rows:
        stake = int(row[1])
        payout = int(row[2]) if row[2] is not None else 0
        is_correct = row[3]

        total_staked += stake
        total_earned += payout

        if is_correct is not None:
            if bool(is_correct):
                wins += 1
            else:
                losses += 1

    return {
        "date": day_str,
        "user_id": str(user_id),
        "rounds_participated": rounds_participated,
        "wins": wins,
        "losses": losses,
        "total_staked": total_staked,
        "total_earned": total_earned,
        "net_profit": total_earned - total_staked,
    }
