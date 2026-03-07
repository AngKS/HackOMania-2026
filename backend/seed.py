"""Seed ClickHouse with sample data for testing."""

import uuid
from datetime import datetime, timezone

from .clickhouse import get_clickhouse_client, setup_clickhouse_tables


def _now():
    return datetime.now(timezone.utc)


SOURCES = [
    {
        "source_id": uuid.uuid4(),
        "name": "The Straits Times",
        "domain": "straitstimes.com",
        "logo_url": "https://www.straitstimes.com/sites/default/files/st_logo.png",
        "is_credible": 1,
        "community_credibility_pct": 92.5,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "CNA",
        "domain": "channelnewsasia.com",
        "logo_url": "https://www.channelnewsasia.com/sites/default/files/cna_logo.png",
        "is_credible": 1,
        "community_credibility_pct": 90.0,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "BBC News",
        "domain": "bbc.com",
        "logo_url": None,
        "is_credible": 1,
        "community_credibility_pct": 88.0,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "Reuters",
        "domain": "reuters.com",
        "logo_url": None,
        "is_credible": 1,
        "community_credibility_pct": 95.0,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "Fake News Daily",
        "domain": "fakenewsdaily.example.com",
        "logo_url": None,
        "is_credible": 0,
        "community_credibility_pct": 12.0,
        "total_rounds": 0,
        "correctly_voted_rounds": 0,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "source_id": uuid.uuid4(),
        "name": "Clickbait Now",
        "domain": "clickbaitnow.example.com",
        "logo_url": None,
        "is_credible": 0,
        "community_credibility_pct": 8.5,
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
            "headline": "Singapore Launches New Green Energy Initiative",
            "article_text": (
                "Singapore has announced a sweeping new green energy initiative "
                "aimed at reducing carbon emissions by 40% by 2035. The plan includes "
                "investments in solar panel farms across the island, expansion of "
                "electric vehicle charging infrastructure, and incentives for businesses "
                "to adopt renewable energy sources."
            ),
            "article_url": "https://straitstimes.com/singapore/green-energy-initiative",
            "source_id": SOURCES[0]["source_id"],
            "source": "The Straits Times",
            "tags": ["environment", "singapore", "energy"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "Global Chip Shortage Expected to Ease by Mid-2026",
            "article_text": (
                "Industry analysts predict the global semiconductor shortage that has "
                "plagued manufacturers since 2020 will finally ease by mid-2026. New "
                "fabrication plants in Taiwan, the United States, and Germany are ramping "
                "up production capacity."
            ),
            "article_url": "https://reuters.com/technology/chip-shortage-easing",
            "source_id": SOURCES[3]["source_id"],
            "source": "Reuters",
            "tags": ["technology", "semiconductors", "global"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "Scientists Discover New Species in Deep Ocean Trench",
            "article_text": (
                "A team of marine biologists from the University of Tokyo has discovered "
                "three previously unknown species living in the Mariana Trench at depths "
                "exceeding 8,000 meters. The organisms were captured on high-resolution "
                "cameras deployed by an unmanned submersible."
            ),
            "article_url": "https://bbc.com/news/science/deep-ocean-discovery",
            "source_id": SOURCES[2]["source_id"],
            "source": "BBC News",
            "tags": ["science", "ocean", "discovery"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "Malaysia and Indonesia Sign Historic Trade Agreement",
            "article_text": (
                "Malaysia and Indonesia have signed a landmark bilateral trade agreement "
                "that will eliminate tariffs on over 500 categories of goods. The deal "
                "is expected to boost bilateral trade by 30% over the next five years."
            ),
            "article_url": "https://channelnewsasia.com/asia/malaysia-indonesia-trade",
            "source_id": SOURCES[1]["source_id"],
            "source": "CNA",
            "tags": ["politics", "trade", "asean"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "5G Towers Confirmed to Cause Mind Control, Leaked Documents Reveal",
            "article_text": (
                "Leaked classified documents from an unnamed government agency have "
                "allegedly confirmed that 5G cellular towers emit frequencies capable "
                "of influencing human thought patterns. Experts we consulted say the "
                "technology uses modulated millimeter waves to subtly alter brainwave patterns."
            ),
            "article_url": "https://fakenewsdaily.example.com/5g-mind-control",
            "source_id": SOURCES[4]["source_id"],
            "source": "Fake News Daily",
            "tags": ["conspiracy", "technology", "health"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "AI Startup Raises $2 Billion in Record Series A Funding",
            "article_text": (
                "Anthropic rival NeuralForge has raised $2 billion in what is being "
                "called the largest Series A funding round in tech history. The San "
                "Francisco-based startup is developing next-generation reasoning AI systems."
            ),
            "article_url": "https://reuters.com/technology/ai-startup-funding",
            "source_id": SOURCES[3]["source_id"],
            "source": "Reuters",
            "tags": ["technology", "AI", "business"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "SHOCKING: All Vaccines Found to Contain Microchips",
            "article_text": (
                "Independent researchers at the Freedom Health Institute have published "
                "a bombshell report claiming that every major vaccine produced since 2020 "
                "contains microscopic tracking devices. The report has not been peer-reviewed."
            ),
            "article_url": "https://clickbaitnow.example.com/vaccine-microchips",
            "source_id": SOURCES[5]["source_id"],
            "source": "Clickbait Now",
            "tags": ["conspiracy", "health", "misinformation"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "Singapore's HDB Resale Prices Hit New Record in Q1 2026",
            "article_text": (
                "HDB resale flat prices have risen for the 14th consecutive quarter, "
                "reaching a new all-time high in Q1 2026. Five-room flats in mature "
                "estates like Toa Payoh and Queenstown are now regularly transacting "
                "above $900,000."
            ),
            "article_url": "https://straitstimes.com/singapore/hdb-resale-record",
            "source_id": SOURCES[0]["source_id"],
            "source": "The Straits Times",
            "tags": ["singapore", "property", "economy"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "WHO Declares New Pandemic Alert for Novel Respiratory Virus",
            "article_text": (
                "The World Health Organization has raised its pandemic alert level to "
                "Phase 5 following the rapid spread of a novel respiratory virus dubbed "
                "HRV-26. First detected in Central Asia in January, the virus has now "
                "been confirmed in 34 countries."
            ),
            "article_url": "https://bbc.com/news/health/who-pandemic-alert",
            "source_id": SOURCES[2]["source_id"],
            "source": "BBC News",
            "tags": ["health", "global", "pandemic"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
        {
            "article_id": uuid.uuid4(),
            "headline": "Electric Vehicle Sales Surpass Petrol Cars in Norway",
            "article_text": (
                "Norway has become the first country where electric vehicle sales have "
                "officially surpassed petrol and diesel car sales combined. EVs accounted "
                "for 68% of all new car registrations in February 2026."
            ),
            "article_url": "https://channelnewsasia.com/world/norway-ev-milestone",
            "source_id": SOURCES[1]["source_id"],
            "source": "CNA",
            "tags": ["environment", "technology", "transport"],
            "is_synthetic": 0,
            "published_date": _now(),
            "created_at": _now(),
            "updated_at": _now(),
        },
    ]


USERS = [
    {
        "user_id": uuid.uuid4(),
        "google_sub": "",
        "username": "alice",
        "email": "alice@example.com",
        "picture_url": None,
        "credits": 100,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "user_id": uuid.uuid4(),
        "google_sub": "",
        "username": "bob",
        "email": "bob@example.com",
        "picture_url": None,
        "credits": 100,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "user_id": uuid.uuid4(),
        "google_sub": "",
        "username": "charlie",
        "email": "charlie@example.com",
        "picture_url": None,
        "credits": 100,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "user_id": uuid.uuid4(),
        "google_sub": "",
        "username": "diana",
        "email": "diana@example.com",
        "picture_url": None,
        "credits": 100,
        "created_at": _now(),
        "updated_at": _now(),
    },
    {
        "user_id": uuid.uuid4(),
        "google_sub": "",
        "username": "evan",
        "email": "evan@example.com",
        "picture_url": None,
        "credits": 100,
        "created_at": _now(),
        "updated_at": _now(),
    },
]


def seed():
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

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

    # Insert users
    user_columns = list(USERS[0].keys())
    user_data = [list(u.values()) for u in USERS]
    client.insert("users", user_data, column_names=user_columns)
    print(f"Inserted {len(USERS)} users.")

    # Verify
    result = client.query("SELECT count() FROM sources")
    print(f"Total sources in DB: {result.result_rows[0][0]}")
    result = client.query("SELECT count() FROM articles FINAL")
    print(f"Total articles in DB: {result.result_rows[0][0]}")
    result = client.query("SELECT count() FROM users FINAL")
    print(f"Total users in DB: {result.result_rows[0][0]}")

    client.close()
    print("Seed complete!")


if __name__ == "__main__":
    seed()
