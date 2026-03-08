"""Backfill tags for existing articles that have no tags.

Usage:
    uv run python backend/tag_articles.py [--batch-size 10] [--dry-run]
"""

import argparse
import time
from datetime import datetime, timezone

from clickhouse import get_clickhouse_client, setup_clickhouse_tables
from services.llm_service import generate_tags


def backfill_tags(batch_size: int = 10, dry_run: bool = False):
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

    result = client.query(
        "SELECT article_id, headline, article_text FROM articles FINAL WHERE empty(tags)"
    )
    rows = result.result_rows

    if not rows:
        print("No untagged articles found.")
        client.close()
        return

    print(f"Found {len(rows)} untagged articles.")
    if dry_run:
        for i, row in enumerate(rows, 1):
            print(f"  {i}. {row[1][:80]}")
        print("\n(dry run — no changes made)")
        client.close()
        return

    tagged = 0
    for i in range(0, len(rows), batch_size):
        batch = rows[i : i + batch_size]
        article_ids = []
        tag_lists = []

        for article_id, headline, article_text in batch:
            tags = generate_tags(headline, article_text)
            if tags:
                article_ids.append(article_id)
                tag_lists.append(tags)
                tagged += 1
                print(f"  Tagged {tagged}/{len(rows)}: {headline[:80]} -> {tags}")
            else:
                print(f"  [SKIP] No tags generated: {headline[:80]}")
            time.sleep(0.5)

        if not article_ids:
            continue

        # Re-read full rows and re-insert with updated tags (ReplacingMergeTree upsert)
        placeholders = ", ".join(f"'{aid}'" for aid in article_ids)
        full_rows = client.query(
            f"SELECT * FROM articles FINAL WHERE article_id IN ({placeholders})"
        )
        col_names = list(full_rows.column_names)

        tag_col_idx = col_names.index("tags")
        updated_at_idx = col_names.index("updated_at")

        updated_rows = []
        id_to_tags = dict(zip(article_ids, tag_lists))
        now = datetime.now(timezone.utc)

        for row in full_rows.result_rows:
            row = list(row)
            aid = row[col_names.index("article_id")]
            if aid in id_to_tags:
                row[tag_col_idx] = id_to_tags[aid]
                row[updated_at_idx] = now
                updated_rows.append(row)

        if updated_rows:
            client.insert("articles", updated_rows, column_names=col_names)

    print(f"\nDone. Tagged {tagged}/{len(rows)} articles.")
    client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Backfill tags for untagged articles")
    parser.add_argument("--batch-size", type=int, default=10)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    backfill_tags(batch_size=args.batch_size, dry_run=args.dry_run)
