"""Core simulation: rounds, votes, settlement, and credit transactions."""

from __future__ import annotations

import random
import uuid
from datetime import timedelta

from ..config import (
    BASE_DATE,
    END_DATE,
    NUM_ROUNDS,
    PROFILES,
    ROUND_DURATION_HOURS,
    ROUND_SPACING_HOURS,
)
from ..ledger import UserLedger


def simulate(
    articles: list[dict],
    sources: list[dict],
    users: list[dict],
    ledgers: dict[uuid.UUID, UserLedger],
) -> tuple[list[dict], list[dict], list[dict]]:
    """Run the full round/vote/settlement simulation.

    Returns (rounds, votes, round_settlements).
    """
    rng = random.Random(42)

    # Build lookup: source_id -> source dict
    source_map = {s["source_id"]: s for s in sources}
    # Build lookup: article_id -> article dict
    article_map = {a["article_id"]: a for a in articles}

    # Pick articles for rounds (sample without replacement, then cycle)
    available_articles = list(articles)
    rng.shuffle(available_articles)

    all_rounds: list[dict] = []
    all_votes: list[dict] = []
    all_settlements: list[dict] = []

    for round_idx in range(NUM_ROUNDS):
        # Space rounds ~18 hours apart
        opens_at = BASE_DATE + timedelta(hours=round_idx * ROUND_SPACING_HOURS + 24)
        if opens_at > END_DATE:
            break
        closes_at = opens_at + timedelta(hours=ROUND_DURATION_HOURS)
        settled_at = closes_at + timedelta(minutes=rng.randint(5, 30))

        # Pick article
        article = available_articles[round_idx % len(available_articles)]
        source = source_map[article["source_id"]]
        is_credible = source["is_credible"] == 1
        result = "credible" if is_credible else "not_credible"

        round_id = uuid.uuid5(
            uuid.NAMESPACE_OID, f"round-{round_idx}-{article['article_id']}"
        )

        # Collect votes
        round_votes: list[dict] = []
        credible_credits = 0
        not_credible_credits = 0

        for user in users:
            user_id = user["user_id"]
            behavior_type = user["_behavior_type"]
            profile = PROFILES[behavior_type]
            ledger = ledgers[user_id]

            # Skip if user hasn't joined yet
            if user["created_at"] > opens_at:
                continue

            # Participation check
            if rng.random() > profile.participation_rate:
                continue

            # Determine vote choice based on behavior profile
            votes_correctly = rng.random() < profile.correct_vote_pct
            if votes_correctly:
                vote_choice = result  # correct side
            else:
                vote_choice = "not_credible" if result == "credible" else "credible"

            # Determine stake
            stake = rng.randint(profile.stake_min, profile.stake_max)
            stake = min(stake, ledger.balance)
            if stake <= 0:
                continue

            # Record stake
            vote_ts = opens_at + timedelta(
                minutes=rng.randint(5, ROUND_DURATION_HOURS * 60 - 5)
            )
            if not ledger.stake(stake, round_id, vote_ts):
                continue

            if vote_choice == "credible":
                credible_credits += stake
            else:
                not_credible_credits += stake

            round_votes.append({
                "vote_id": uuid.uuid5(uuid.NAMESPACE_OID, f"vote-{round_id}-{user_id}"),
                "round_id": round_id,
                "article_id": article["article_id"],
                "user_id": user_id,
                "vote_choice": vote_choice,
                "credits_staked": stake,
                "payout_received": None,  # filled during settlement
                "is_correct": None,
                "voted_at": vote_ts,
                "updated_at": settled_at,
            })

        # Skip round if no votes
        if not round_votes:
            # Refund won't be needed since no stakes
            continue

        total_pool = credible_credits + not_credible_credits
        winning_side = credible_credits if result == "credible" else not_credible_credits
        no_winners = winning_side == 0

        # Settle votes
        for vote in round_votes:
            user_id = vote["user_id"]
            ledger = ledgers[user_id]
            stake = vote["credits_staked"]
            vote_correct = vote["vote_choice"] == result

            if no_winners:
                payout = stake
                ledger.refund(stake, round_id, settled_at)
            elif vote_correct:
                payout = (stake * total_pool) // winning_side
                ledger.win(payout, round_id, settled_at)
            else:
                payout = 0
                ledger.lose(round_id, settled_at)

            vote["payout_received"] = payout
            vote["is_correct"] = 1 if vote_correct else 0

        all_votes.extend(round_votes)

        # Create round record
        all_rounds.append({
            "round_id": round_id,
            "article_id": article["article_id"],
            "opens_at": opens_at,
            "closes_at": closes_at,
            "status": "settled",
            "result": result,
            "total_credits_staked": total_pool,
            "credible_credits": credible_credits,
            "not_credible_credits": not_credible_credits,
            "settled_at": settled_at,
            "created_at": opens_at,
            "updated_at": settled_at,
        })

        # Create settlement analytics row
        all_settlements.append({
            "round_id": round_id,
            "article_id": article["article_id"],
            "result": result,
            "total_credits_staked": total_pool,
            "credible_credits": credible_credits,
            "not_credible_credits": not_credible_credits,
            "settled_at": settled_at,
        })

    return all_rounds, all_votes, all_settlements
