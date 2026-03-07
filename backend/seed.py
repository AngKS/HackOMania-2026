"""Seed ClickHouse with sample data for testing."""

import uuid
from datetime import datetime, timezone

from .clickhouse import get_clickhouse_client


def _now():
    return datetime.now(timezone.utc)


SOURCES = [
    {
        "source_id": uuid.uuid4(),
        "name": "The Straits Times",
        "domain": "straitstimes.com",
        "logo_url": None,
        "is_credible": 1,
        "community_credibility_pct": 92.5,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "FakeNewsDaily",
        "domain": "fakenewsdaily.example",
        "logo_url": None,
        "is_credible": 0,
        "community_credibility_pct": 12.3,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "Channel NewsAsia",
        "domain": "channelnewsasia.com",
        "logo_url": None,
        "is_credible": 1,
        "community_credibility_pct": 88.0,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
]


def _make_articles():
    return [
        {
            "article_id": uuid.uuid4(),
            "headline": "Singapore launches new AI research centre",
            "article_text": "The government announced a $500 million investment in artificial intelligence research, aiming to position Singapore as a global AI hub.",
            "article_url": "https://straitstimes.com/tech/ai-centre",
            "source_id": SOURCES[0]["source_id"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "BREAKING: Moon found to be made of cheese",
            "article_text": "Scientists have confirmed that the moon is indeed made of aged cheddar, according to sources who declined to be named.",
            "article_url": "https://fakenewsdaily.example/moon-cheese",
            "source_id": SOURCES[1]["source_id"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "HackOMania 2026 kicks off with record participation",
            "article_text": "Over 500 participants gathered at the hackathon venue for this year's HackOMania, tackling challenges in sustainability, health, and media literacy.",
            "article_url": "https://channelnewsasia.com/hackathon",
            "source_id": SOURCES[2]["source_id"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "AI-generated article: Climate change impacts in Southeast Asia",
            "article_text": "This article was synthetically generated to test the platform's ability to detect AI-written content about rising sea levels in the region.",
            "article_url": None,
            "source_id": SOURCES[0]["source_id"],
            "is_synthetic": 1,
            "published_date": None,
            "created_at": _now(),
            "updated_at": _now(),
        },
    ]


def seed():
    client = get_clickhouse_client()

    # Insert sources
    source_columns = list(SOURCES[0].keys())
    source_data = [list(s.values()) for s in SOURCES]
    client.insert("sources", source_data, column_names=source_columns)
    print(f"Inserted {len(SOURCES)} sources.")

    # Insert articles
    articles = _make_articles()
    article_columns = list(articles[0].keys())
    article_data = [list(a.values()) for a in articles]
    client.insert("articles", article_data, column_names=article_columns)
    print(f"Inserted {len(articles)} articles.")

    # Verify
    result = client.query("SELECT count() FROM sources")
    print(f"Total sources in DB: {result.result_rows[0][0]}")
    result = client.query("SELECT count() FROM articles FINAL")
    print(f"Total articles in DB: {result.result_rows[0][0]}")

    client.close()
    print("Done!")


if __name__ == "__main__":
    seed()
