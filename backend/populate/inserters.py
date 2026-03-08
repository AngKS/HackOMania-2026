"""Bulk ClickHouse insert helpers."""

from __future__ import annotations

import uuid
from typing import Any


def _rows_from_dicts(
    data: list[dict], columns: list[str]
) -> list[list[Any]]:
    """Convert list of dicts to list of row-lists matching column order."""
    return [[d[c] for c in columns] for d in data]


def insert_sources(client, sources: list[dict]) -> int:
    cols = [
        "source_id", "name", "domain", "logo_url", "is_credible",
        "community_credibility_pct", "total_rounds", "correctly_voted_rounds",
        "created_at", "updated_at",
    ]
    rows = _rows_from_dicts(sources, cols)
    client.insert("sources", rows, column_names=cols)
    return len(rows)


def insert_articles(client, articles: list[dict]) -> int:
    cols = [
        "article_id", "headline", "article_text", "article_url", "source_id",
        "source", "tags", "is_synthetic", "published_date", "created_at", "updated_at",
    ]
    rows = _rows_from_dicts(articles, cols)
    client.insert("articles", rows, column_names=cols)
    return len(rows)


def insert_users(client, users: list[dict]) -> int:
    cols = [
        "user_id", "google_sub", "username", "email", "picture_url",
        "credits", "created_at", "updated_at",
    ]
    # Filter out internal fields like _behavior_type
    rows = [[u[c] for c in cols] for u in users]
    client.insert("users", rows, column_names=cols)
    return len(rows)


def insert_credit_transactions(client, transactions: list[dict]) -> int:
    if not transactions:
        return 0
    cols = [
        "tx_id", "user_id", "amount", "balance_after",
        "reason", "round_id", "created_at",
    ]
    rows = _rows_from_dicts(transactions, cols)
    client.insert("credit_transactions", rows, column_names=cols)
    return len(rows)


def insert_rounds(client, rounds: list[dict]) -> int:
    cols = [
        "round_id", "article_id", "opens_at", "closes_at", "status",
        "result", "total_credits_staked", "credible_credits",
        "not_credible_credits", "settled_at", "created_at", "updated_at",
    ]
    rows = _rows_from_dicts(rounds, cols)
    client.insert("rounds", rows, column_names=cols)
    return len(rows)


def insert_votes(client, votes: list[dict]) -> int:
    cols = [
        "vote_id", "round_id", "article_id", "user_id", "vote_choice",
        "credits_staked", "payout_received", "is_correct",
        "voted_at", "updated_at",
    ]
    rows = _rows_from_dicts(votes, cols)
    client.insert("votes", rows, column_names=cols)
    return len(rows)


def insert_vote_logs(client, votes: list[dict]) -> int:
    """Insert analytics copies of votes."""
    cols = [
        "vote_id", "round_id", "article_id", "user_id", "vote_choice",
        "credits_staked", "voted_at",
    ]
    rows = [[v[c] for c in cols] for v in votes]
    client.insert("vote_logs", rows, column_names=cols)
    return len(rows)


def insert_round_settlements(client, settlements: list[dict]) -> int:
    cols = [
        "round_id", "article_id", "result", "total_credits_staked",
        "credible_credits", "not_credible_credits", "settled_at",
    ]
    rows = _rows_from_dicts(settlements, cols)
    client.insert("round_settlements", rows, column_names=cols)
    return len(rows)


def insert_comments(client, comments: list[dict]) -> int:
    cols = [
        "comment_id", "article_id", "user_id", "parent_comment_id",
        "content", "upvotes", "created_at", "updated_at",
    ]
    rows = _rows_from_dicts(comments, cols)
    client.insert("comments", rows, column_names=cols)
    return len(rows)


def insert_comment_upvotes(client, upvotes: list[dict]) -> int:
    cols = ["comment_id", "user_id", "created_at"]
    rows = _rows_from_dicts(upvotes, cols)
    client.insert("comment_upvotes", rows, column_names=cols)
    return len(rows)


def update_source_stats(
    client,
    sources: list[dict],
    rounds: list[dict],
    votes: list[dict],
) -> None:
    """Compute and update source stats: total_rounds, correctly_voted_rounds, community_credibility_pct."""
    from datetime import datetime, timezone

    # Build article->source mapping
    # and round->result mapping
    round_article = {r["round_id"]: r["article_id"] for r in rounds}
    round_result = {r["round_id"]: r["result"] for r in rounds}

    # For each source, count rounds and correct votes
    source_rounds: dict[uuid.UUID, set] = {s["source_id"]: set() for s in sources}
    source_correct_votes: dict[uuid.UUID, int] = {s["source_id"]: 0 for s in sources}
    source_total_votes: dict[uuid.UUID, int] = {s["source_id"]: 0 for s in sources}

    # We need article->source mapping
    # Will be passed from outside if needed, but let's compute from sources data
    # Actually we need article data too. Let's use a different approach.
    # We'll compute from rounds and votes directly.

    # Build round_id -> source_id via articles (passed indirectly through rounds)
    # We need article data for this. Let's accept it as a param.
    pass


def update_source_stats_v2(
    client,
    sources: list[dict],
    articles: list[dict],
    rounds: list[dict],
    votes: list[dict],
) -> None:
    """Compute and update source stats."""
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc)

    article_source = {a["article_id"]: a["source_id"] for a in articles}
    round_result = {r["round_id"]: r["result"] for r in rounds}

    # Track per source
    source_round_ids: dict[uuid.UUID, set] = {s["source_id"]: set() for s in sources}
    source_correct_rounds: dict[uuid.UUID, set] = {s["source_id"]: set() for s in sources}

    for r in rounds:
        src_id = article_source.get(r["article_id"])
        if src_id:
            source_round_ids[src_id].add(r["round_id"])

    # A round is "correctly voted" if the majority of votes were correct
    round_vote_counts: dict[uuid.UUID, dict] = {}
    for v in votes:
        rid = v["round_id"]
        if rid not in round_vote_counts:
            round_vote_counts[rid] = {"correct": 0, "incorrect": 0}
        if v.get("is_correct"):
            round_vote_counts[rid]["correct"] += 1
        else:
            round_vote_counts[rid]["incorrect"] += 1

    for rid, counts in round_vote_counts.items():
        if counts["correct"] > counts["incorrect"]:
            # Find source for this round
            for r in rounds:
                if r["round_id"] == rid:
                    src_id = article_source.get(r["article_id"])
                    if src_id:
                        source_correct_rounds[src_id].add(rid)
                    break

    # Update each source
    for source in sources:
        sid = source["source_id"]
        total = len(source_round_ids[sid])
        correct = len(source_correct_rounds.get(sid, set()))
        pct = (correct / total * 100) if total > 0 else None

        # Use ReplacingMergeTree — insert updated row
        cols = [
            "source_id", "name", "domain", "logo_url", "is_credible",
            "community_credibility_pct", "total_rounds", "correctly_voted_rounds",
            "created_at", "updated_at",
        ]
        row = [
            source["source_id"], source["name"], source["domain"],
            source["logo_url"], source["is_credible"],
            pct, total, correct,
            source["created_at"], now,
        ]
        client.insert("sources", [row], column_names=cols)


def update_user_credits(
    client,
    users: list[dict],
    ledgers: dict[uuid.UUID, Any],
) -> None:
    """Update users with final credit balances from ledgers."""
    from datetime import datetime, timezone

    now = datetime.now(timezone.utc)
    cols = [
        "user_id", "google_sub", "username", "email", "picture_url",
        "credits", "created_at", "updated_at",
    ]
    for user in users:
        uid = user["user_id"]
        ledger = ledgers[uid]
        row = [
            user["user_id"], user["google_sub"], user["username"],
            user["email"], user["picture_url"],
            ledger.balance,
            user["created_at"], now,
        ]
        client.insert("users", [row], column_names=cols)


def truncate_all(client) -> None:
    """Truncate all tables for clean populate."""
    tables = [
        "comment_upvotes", "comments", "round_settlements", "vote_logs",
        "votes", "rounds", "credit_transactions", "articles",
        "article_back_sources", "bots", "users", "sources",
        # Analytics / MV stores
        "mv_round_vote_stats_store", "mv_source_activity_store",
        "mv_daily_activity_store", "article_chains",
    ]
    for table in tables:
        try:
            client.command(f"TRUNCATE TABLE IF EXISTS {table}")
        except Exception as e:
            print(f"  Warning: could not truncate {table}: {e}")
