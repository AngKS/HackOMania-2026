"""CLI entry point: uv run python -m scraper <seed_url> [--max-depth 3] [--db-path data/scraper.db]"""

from __future__ import annotations

import argparse
import sys

from scraper.config import ScraperSettings
from scraper.engine import run_scraper


def main() -> None:
    parser = argparse.ArgumentParser(
        prog="scraper",
        description="TruthStake news article scraping pipeline",
    )
    parser.add_argument("seed_url", help="URL to start scraping from")
    parser.add_argument("--max-depth", type=int, default=None, help="Maximum BFS depth (default: 3)")
    parser.add_argument("--db-path", default=None, help="SQLite database path (default: data/scraper.db)")

    args = parser.parse_args()

    settings = ScraperSettings()

    if args.max_depth is not None:
        settings.max_depth = args.max_depth
    if args.db_path is not None:
        settings.sqlite_db_path = args.db_path

    print(f"Starting scraper with seed: {args.seed_url}")
    print(f"Max depth: {settings.max_depth}")
    print(f"SQLite DB: {settings.sqlite_db_path}")
    print()

    run_scraper(args.seed_url, settings)


if __name__ == "__main__":
    main()
