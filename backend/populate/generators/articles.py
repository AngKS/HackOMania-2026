"""Fetch articles from ClickHouse. Falls back to defaults if DB has too few."""

import random
import uuid
from datetime import timedelta

from ..config import BASE_DATE, NUM_ARTICLES


def fetch_articles(client, sources: list[dict]) -> list[dict]:
    """Fetch articles from ClickHouse, linked to the provided sources."""
    source_ids = {s["source_id"] for s in sources}

    result = client.query(
        "SELECT article_id, headline, article_text, article_url, source_id, "
        "source, tags, is_synthetic, published_date, created_at, updated_at "
        "FROM articles "
        "ORDER BY created_at DESC"
    )
    cols = result.column_names
    articles = []
    for row in result.result_rows:
        art = dict(zip(cols, row))
        # Normalize types
        art["is_synthetic"] = int(art.get("is_synthetic", 0))
        art["tags"] = list(art.get("tags", []))
        # Only include articles whose source is in our source set
        if art["source_id"] in source_ids:
            articles.append(art)

    if articles:
        print(f"  Fetched {len(articles)} articles from DB")
        return articles

    print("  No articles found in DB, using defaults...")
    return _default_articles(sources)


def _default_articles(sources: list[dict]) -> list[dict]:
    """Minimal fallback articles if DB is empty."""
    rng = random.Random(42)
    credible_sources = [s for s in sources if s["is_credible"] == 1]
    not_credible_sources = [s for s in sources if s["is_credible"] == 0]

    fallback = [
        ("Singapore Launches $5B Green Energy Initiative",
         "Singapore has unveiled a comprehensive green energy plan...",
         ["environment", "singapore"], True),
        ("Global Chip Shortage Expected to Ease by Q3 2026",
         "The semiconductor shortage is projected to resolve...",
         ["technology", "semiconductors"], True),
        ("WHO Reports 30% Decline in Global Malaria Deaths",
         "The WHO annual malaria report shows remarkable progress...",
         ["health", "global"], True),
        ("EV Sales Surpass 50% Market Share in Europe",
         "Electric vehicles have captured more than half of new car sales...",
         ["technology", "environment"], True),
        ("5G Towers Cause Mind Control, Leaked Documents Reveal",
         "Leaked documents allege 5G towers emit mind-altering frequencies...",
         ["conspiracy", "technology"], False),
        ("All Vaccines Found to Contain Nano-Tracking Devices",
         "Independent researchers claim vaccines contain tracking chips...",
         ["conspiracy", "health"], False),
    ]

    articles = []
    for i, (headline, body, tags, is_cred) in enumerate(fallback):
        pool = credible_sources if is_cred else not_credible_sources
        if not pool:
            continue
        source = pool[i % len(pool)]
        pub_date = BASE_DATE + timedelta(hours=i * 12)
        articles.append({
            "article_id": uuid.uuid5(uuid.NAMESPACE_URL, headline),
            "headline": headline,
            "article_text": body,
            "article_url": f"https://{source['domain']}/articles/{i}",
            "source_id": source["source_id"],
            "source": source["name"],
            "tags": tags,
            "is_synthetic": 1,
            "published_date": pub_date,
            "created_at": pub_date,
            "updated_at": pub_date,
        })

    return articles
