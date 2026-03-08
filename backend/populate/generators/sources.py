"""Fetch sources from ClickHouse. Falls back to deterministic defaults if DB is empty."""

import uuid
from datetime import timedelta

from ..config import BASE_DATE


def fetch_sources(client) -> list[dict]:
    """Fetch all sources from ClickHouse."""
    result = client.query(
        "SELECT source_id, name, domain, logo_url, is_credible, "
        "community_credibility_pct, total_rounds, correctly_voted_rounds, "
        "created_at, updated_at "
        "FROM sources"
    )
    cols = result.column_names
    sources = [dict(zip(cols, row)) for row in result.result_rows]

    if sources:
        # Normalize is_credible to int (ClickHouse returns UInt8)
        for s in sources:
            s["is_credible"] = int(s["is_credible"])
        return sources

    print("  No sources found in DB, using defaults...")
    return _default_sources()


def _default_sources() -> list[dict]:
    """Fallback deterministic sources if DB is empty."""
    base = BASE_DATE - timedelta(days=7)

    credible = [
        ("The Straits Times", "straitstimes.com"),
        ("CNA", "channelnewsasia.com"),
        ("BBC News", "bbc.com"),
        ("Reuters", "reuters.com"),
        ("Associated Press", "apnews.com"),
        ("The Guardian", "theguardian.com"),
        ("NPR", "npr.org"),
        ("Al Jazeera", "aljazeera.com"),
        ("The New York Times", "nytimes.com"),
        ("The Washington Post", "washingtonpost.com"),
        ("South China Morning Post", "scmp.com"),
        ("NHK World", "www3.nhk.or.jp"),
    ]

    not_credible = [
        ("Fake News Daily", "fakenewsdaily.example.com"),
        ("Clickbait Now", "clickbaitnow.example.com"),
        ("Truth Unleashed", "truthunleashed.example.com"),
        ("The Conspiracy Wire", "conspiracywire.example.com"),
        ("Freedom Press Network", "freedompressnet.example.com"),
        ("Global Insider Report", "globalinsiderreport.example.com"),
        ("Wake Up World News", "wakeupworldnews.example.com"),
        ("The Patriot Beacon", "patriotbeacon.example.com"),
    ]

    sources = []
    for i, (name, domain) in enumerate(credible):
        ts = base + timedelta(hours=i * 2)
        sources.append({
            "source_id": uuid.uuid5(uuid.NAMESPACE_DNS, domain),
            "name": name, "domain": domain, "logo_url": None,
            "is_credible": 1, "community_credibility_pct": None,
            "total_rounds": 0, "correctly_voted_rounds": 0,
            "created_at": ts, "updated_at": ts,
        })
    for i, (name, domain) in enumerate(not_credible):
        ts = base + timedelta(hours=(len(credible) + i) * 2)
        sources.append({
            "source_id": uuid.uuid5(uuid.NAMESPACE_DNS, domain),
            "name": name, "domain": domain, "logo_url": None,
            "is_credible": 0, "community_credibility_pct": None,
            "total_rounds": 0, "correctly_voted_rounds": 0,
            "created_at": ts, "updated_at": ts,
        })
    return sources
