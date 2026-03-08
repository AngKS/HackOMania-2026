"""Entry point: cd backend && uv run python -m populate [--clean] [--skip-ai]"""

from __future__ import annotations

import argparse
import os
import sys

# Add backend dir to path so we can import clickhouse, schemas etc.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from clickhouse import get_clickhouse_client, setup_clickhouse_tables
from populate import inserters
from populate.generators.articles import fetch_articles, _default_articles
from populate.generators.comments import generate_comments
from populate.generators.rounds_and_votes import simulate
from populate.generators.sources import fetch_sources
from populate.generators.users import generate_users


def main():
    parser = argparse.ArgumentParser(description="Populate TruthStake with rich demo data")
    parser.add_argument("--clean", action="store_true", help="Truncate all tables before populating")
    parser.add_argument("--skip-ai", action="store_true", help="Use hardcoded fallback content (no OpenAI calls)")
    args = parser.parse_args()

    print("Connecting to ClickHouse...")
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

    # --- Step 1: Fetch sources from DB ---
    # When --clean, we need to fetch BEFORE truncating so we keep the real data
    print("\nFetching sources from DB...")
    sources = fetch_sources(client)
    sources_from_db = len(sources) > 0
    credible_count = sum(1 for s in sources if s["is_credible"] == 1)
    not_credible_count = sum(1 for s in sources if s["is_credible"] == 0)
    print(f"  {len(sources)} sources ({credible_count} credible, {not_credible_count} not credible)")

    # --- Step 2: Fetch articles from DB ---
    print("Fetching articles from DB...")
    articles = fetch_articles(client, sources)
    articles_from_db = len(articles) > 0
    print(f"  {len(articles)} articles")

    # --- Step 3: Now truncate if --clean ---
    if args.clean:
        print("\nTruncating all tables...")
        inserters.truncate_all(client)

    # --- Step 4: Generate users ---
    print("\nGenerating users...")
    ai_personas = None
    if not args.skip_ai:
        try:
            from populate.crew import run_crew
            source_names = [s["name"] for s in sources]
            ai_data = run_crew(source_names, [a["headline"] for a in articles])
            ai_personas = ai_data.get("personas")
            print(f"  CrewAI generated {len(ai_personas or [])} personas")
        except Exception as e:
            print(f"  CrewAI not available ({e}), using defaults.")

    users, ledgers = generate_users(ai_personas)
    print(f"  {len(users)} users")

    # --- Step 5: Simulate rounds, votes, settlement ---
    print("Simulating rounds and votes...")
    rounds, votes, settlements = simulate(articles, sources, users, ledgers)
    print(f"  {len(rounds)} rounds, {len(votes)} votes, {len(settlements)} settlements")

    # --- Step 6: Generate comments ---
    print("Generating comments...")
    comments, upvotes = generate_comments(rounds, articles, sources, users)
    print(f"  {len(comments)} comments, {len(upvotes)} upvotes")

    # --- Step 7: Collect all transactions ---
    all_transactions = []
    for ledger in ledgers.values():
        all_transactions.extend(ledger.transactions)
    all_transactions.sort(key=lambda t: t["created_at"])
    print(f"  {len(all_transactions)} credit transactions total")

    # --- Step 8: Insert everything ---
    print("\nInserting into ClickHouse...")

    # Re-insert sources and articles if we truncated
    if args.clean:
        n = inserters.insert_sources(client, sources)
        print(f"  sources: {n}")

        n = inserters.insert_articles(client, articles)
        print(f"  articles: {n}")
    else:
        print(f"  sources: skipped (already in DB)")
        print(f"  articles: skipped (already in DB)")

    n = inserters.insert_users(client, users)
    print(f"  users: {n}")

    n = inserters.insert_credit_transactions(client, all_transactions)
    print(f"  credit_transactions: {n}")

    n = inserters.insert_rounds(client, rounds)
    print(f"  rounds: {n}")

    n = inserters.insert_votes(client, votes)
    print(f"  votes: {n}")

    n = inserters.insert_vote_logs(client, votes)
    print(f"  vote_logs: {n}")

    n = inserters.insert_round_settlements(client, settlements)
    print(f"  round_settlements: {n}")

    n = inserters.insert_comments(client, comments)
    print(f"  comments: {n}")

    n = inserters.insert_comment_upvotes(client, upvotes)
    print(f"  comment_upvotes: {n}")

    # --- Step 9: Update computed stats ---
    print("\nUpdating source stats...")
    inserters.update_source_stats_v2(client, sources, articles, rounds, votes)

    print("Updating user credit balances...")
    inserters.update_user_credits(client, users, ledgers)

    # --- Step 10: Verify ---
    print("\n--- Verification ---")
    for table in ["sources", "articles", "users", "credit_transactions",
                   "rounds", "votes", "vote_logs", "round_settlements",
                   "comments", "comment_upvotes"]:
        result = client.query(f"SELECT count() FROM {table}")
        print(f"  {table}: {result.result_rows[0][0]}")

    # Ledger integrity check
    print("\n--- Ledger Integrity ---")
    result = client.query(
        "SELECT user_id, sum(amount) as net FROM credit_transactions "
        "GROUP BY user_id ORDER BY net DESC LIMIT 5"
    )
    for row in result.result_rows:
        uid, net = row
        ledger = ledgers.get(uid)
        status = "OK" if ledger and ledger.balance == net else "MISMATCH"
        print(f"  user {str(uid)[:8]}... balance={net} [{status}]")

    client.close()
    print("\nPopulate complete!")


if __name__ == "__main__":
    main()
