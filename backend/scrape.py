"""Scrape news sites via Firecrawl and insert into ClickHouse."""

import argparse
import json
import re
import time
import uuid
from datetime import datetime, timezone
from urllib.parse import urlparse

import httpx
from firecrawl import FirecrawlApp

from clickhouse import get_clickhouse_client, setup_clickhouse_tables
from services.llm_service import generate_tags


# ── Site configuration ────────────────────────────────────────────────

KNOWN_CREDIBLE_DOMAINS = {
    "straitstimes.com",
    "channelnewsasia.com",
    "techinasia.com",
    "beritaharian.sg",
    "thestar.com.my",
    "zaobao.com.sg",
    "tamilmurasu.com.sg",
}

SITES = [
    {"name": "The Straits Times", "url": "https://www.straitstimes.com", "domain": "straitstimes.com"},
    {"name": "Mothership", "url": "https://mothership.sg", "domain": "mothership.sg"},
    {"name": "Tech in Asia", "url": "https://www.techinasia.com", "domain": "techinasia.com"},
    {"name": "Berita Harian", "url": "https://www.beritaharian.sg", "domain": "beritaharian.sg"},
    {"name": "The Star", "url": "https://www.thestar.com.my", "domain": "thestar.com.my"},
    {"name": "Zaobao", "url": "https://www.zaobao.com.sg", "domain": "zaobao.com.sg"},
    {"name": "Tamil Murasu", "url": "https://www.tamilmurasu.com.sg", "domain": "tamilmurasu.com.sg"},
    {"name": "Micronews", "url": "https://www.micronews.site", "domain": "micronews.site"},
]

ARTICLES_PER_SITE = 5

# Domains to exclude from back-source extraction
SOCIAL_INFRA_DOMAINS = {
    "facebook.com", "twitter.com", "x.com", "instagram.com", "youtube.com",
    "linkedin.com", "tiktok.com", "reddit.com", "whatsapp.com", "telegram.org",
    "t.me", "google.com", "googleapis.com", "gstatic.com", "cloudflare.com",
    "cloudfront.net", "amazonaws.com", "apple.com", "microsoft.com",
    "fonts.googleapis.com", "cdn.jsdelivr.net", "gravatar.com",
}


# ── Helpers ───────────────────────────────────────────────────────────

def _now():
    return datetime.now(timezone.utc)


def extract_domain(url: str) -> str:
    """Extract domain from URL, stripping www. prefix."""
    host = urlparse(url).netloc
    return host.removeprefix("www.")


def is_article_url(url: str, site_domain: str) -> bool:
    """Heuristic: article URLs have path depth >= 2 and avoid non-article paths."""
    parsed = urlparse(url)
    domain = parsed.netloc.removeprefix("www.")
    if domain != site_domain:
        return False
    path = parsed.path.rstrip("/")
    if not path:
        return False
    segments = [s for s in path.split("/") if s]
    if len(segments) < 2:
        return False
    exclude_prefixes = ("/author/", "/tag/", "/category/", "/page/", "/search", "/login", "/signup")
    for prefix in exclude_prefixes:
        if path.startswith(prefix):
            return False
    return True


def parse_article_content(markdown: str, url: str) -> dict | None:
    """Extract headline, body, and published_date from markdown content."""
    if not markdown or len(markdown.strip()) < 100:
        return None

    # Extract headline from first # line
    headline = None
    lines = markdown.split("\n")
    for line in lines:
        stripped = line.strip()
        if stripped.startswith("# ") and not stripped.startswith("##"):
            headline = stripped[2:].strip()
            break

    if not headline:
        # Fallback: use first non-empty line
        for line in lines:
            stripped = line.strip()
            if stripped and not stripped.startswith("![") and not stripped.startswith("http"):
                headline = stripped[:200]
                break

    if not headline:
        return None

    # Extract published date (common patterns)
    published_date = None
    date_patterns = [
        r"(\d{4}-\d{2}-\d{2})",  # 2026-03-08
        r"(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\w*\s+\d{4})",  # 8 March 2026
    ]
    for pattern in date_patterns:
        match = re.search(pattern, markdown)
        if match:
            try:
                date_str = match.group(1)
                for fmt in ("%Y-%m-%d", "%d %B %Y", "%d %b %Y"):
                    try:
                        published_date = datetime.strptime(date_str, fmt).replace(tzinfo=timezone.utc)
                        break
                    except ValueError:
                        continue
            except Exception:
                pass
            if published_date:
                break

    return {
        "headline": headline,
        "article_text": markdown,
        "article_url": url,
        "published_date": published_date,
    }


def extract_back_sources(links: list[str], article_domain: str) -> list[dict]:
    """Extract external source links, deduplicated by domain."""
    seen_domains = set()
    results = []
    for link in links:
        try:
            domain = extract_domain(link)
        except Exception:
            continue
        if not domain or domain == article_domain:
            continue
        if domain in SOCIAL_INFRA_DOMAINS:
            continue
        if domain in seen_domains:
            continue
        seen_domains.add(domain)
        results.append({"url": link, "domain": domain})
    return results


# ── Deduplication ─────────────────────────────────────────────────────

def get_existing_source_domains(client) -> dict[str, uuid.UUID]:
    """Return {domain: source_id} for all existing sources."""
    result = client.query("SELECT domain, source_id FROM sources")
    return {row[0]: row[1] for row in result.result_rows}


def get_existing_article_urls(client) -> set[str]:
    """Return set of article_urls already in DB."""
    result = client.query("SELECT article_url FROM articles WHERE article_url IS NOT NULL")
    return {row[0] for row in result.result_rows}


# ── ClickHouse inserts ────────────────────────────────────────────────

def insert_sources(client, sources: list[dict]):
    if not sources:
        return
    columns = ["source_id", "name", "domain", "logo_url", "is_credible",
                "community_credibility_pct", "total_rounds", "correctly_voted_rounds",
                "created_at", "updated_at"]
    data = [[s[c] for c in columns] for s in sources]
    client.insert("sources", data, column_names=columns)


def insert_articles(client, articles: list[dict]):
    if not articles:
        return
    columns = ["article_id", "headline", "article_text", "article_url", "source_id",
                "is_synthetic", "tags", "published_date", "created_at", "updated_at"]
    data = [[a[c] for c in columns] for a in articles]
    client.insert("articles", data, column_names=columns)


def insert_back_sources(client, back_sources: list[dict]):
    if not back_sources:
        return
    columns = ["article_id", "source_id", "citation"]
    data = [[bs[c] for c in columns] for bs in back_sources]
    client.insert("article_back_sources", data, column_names=columns)


# ── Core pipeline ─────────────────────────────────────────────────────

def discover_article_urls(app: FirecrawlApp, site_url: str, site_domain: str, limit: int) -> list[str]:
    """Use Firecrawl map to discover article URLs on a site."""
    try:
        result = app.map(site_url)
        if not result or not result.links:
            return []
        urls = [link.url for link in result.links if is_article_url(link.url, site_domain)]
        return urls[:limit]
    except Exception as e:
        print(f"  [WARN] map failed for {site_url}: {e}")
        # Wait on rate limit before returning
        if "rate limit" in str(e).lower():
            print("  Waiting 30s for rate limit reset...")
            time.sleep(30)
        return []


def scrape_article(app: FirecrawlApp, url: str):
    """Scrape a single article URL via Firecrawl."""
    try:
        response = app.scrape(url, formats=["markdown", "links"])
        return response
    except Exception as e:
        print(f"  [WARN] scrape failed for {url}: {e}")
        if "rate limit" in str(e).lower():
            print("  Waiting 30s for rate limit reset...")
            time.sleep(30)
            try:
                return app.scrape(url, formats=["markdown", "links"])
            except Exception:
                pass
        return None


# ── Main orchestration ────────────────────────────────────────────────

def scrape_all(articles_per_site: int = ARTICLES_PER_SITE, site_filter: list[str] | None = None):
    app = FirecrawlApp()  # reads FIRECRAWL_API_KEY from env
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

    existing_domains = get_existing_source_domains(client)
    existing_urls = get_existing_article_urls(client)

    sites = SITES
    if site_filter:
        filter_lower = [s.lower() for s in site_filter]
        sites = [s for s in SITES if s["name"].lower() in filter_lower or s["domain"] in filter_lower]

    total_articles = 0
    total_back_sources = 0

    for site in sites:
        print(f"\n--- {site['name']} ({site['domain']}) ---")

        # Ensure source exists
        if site["domain"] not in existing_domains:
            now = _now()
            source_record = {
                "source_id": uuid.uuid4(),
                "name": site["name"],
                "domain": site["domain"],
                "logo_url": None,
                "is_credible": 1 if site["domain"] in KNOWN_CREDIBLE_DOMAINS else 0,
                "community_credibility_pct": None,
                "total_rounds": 0,
                "correctly_voted_rounds": 0,
                "created_at": now,
                "updated_at": now,
            }
            try:
                insert_sources(client, [source_record])
                existing_domains[site["domain"]] = source_record["source_id"]
                print(f"  Created source: {site['name']}")
            except Exception as e:
                print(f"  [ERR] Failed to insert source {site['name']}: {e}")
                continue

        source_id = existing_domains[site["domain"]]

        # Discover article URLs
        urls = discover_article_urls(app, site["url"], site["domain"], articles_per_site * 3)
        urls = [u for u in urls if u not in existing_urls]
        urls = urls[:articles_per_site]
        print(f"  Found {len(urls)} new article URLs")

        if not urls:
            continue

        site_articles = []
        site_back_sources = []
        new_sources_batch = []

        for url in urls:
            response = scrape_article(app, url)
            if not response:
                continue

            markdown = response.markdown or ""
            links = response.links or []

            parsed = parse_article_content(markdown, url)
            if not parsed:
                print(f"  [SKIP] Could not parse: {url}")
                continue

            now = _now()
            article_id = uuid.uuid4()
            tags = generate_tags(parsed["headline"], parsed["article_text"])
            article_record = {
                "article_id": article_id,
                "headline": parsed["headline"],
                "article_text": parsed["article_text"],
                "article_url": parsed["article_url"],
                "source_id": source_id,
                "is_synthetic": 0,
                "tags": tags,
                "published_date": parsed["published_date"],
                "created_at": now,
                "updated_at": now,
            }
            site_articles.append(article_record)
            existing_urls.add(url)

            # Extract back-sources
            back_srcs = extract_back_sources(links, site["domain"])
            for bs in back_srcs:
                # Create source record for new back-source domains
                if bs["domain"] not in existing_domains:
                    bs_now = _now()
                    bs_source = {
                        "source_id": uuid.uuid4(),
                        "name": bs["domain"],
                        "domain": bs["domain"],
                        "logo_url": None,
                        "is_credible": 1 if bs["domain"] in KNOWN_CREDIBLE_DOMAINS else 0,
                        "community_credibility_pct": None,
                        "total_rounds": 0,
                        "correctly_voted_rounds": 0,
                        "created_at": bs_now,
                        "updated_at": bs_now,
                    }
                    new_sources_batch.append(bs_source)
                    existing_domains[bs["domain"]] = bs_source["source_id"]

                bs_source_id = existing_domains[bs["domain"]]
                site_back_sources.append({
                    "article_id": article_id,
                    "source_id": bs_source_id,
                    "citation": bs["url"],
                })

            print(f"  Scraped: {parsed['headline'][:80]}")
            time.sleep(0.5)

        # Batch insert per site
        try:
            if new_sources_batch:
                insert_sources(client, new_sources_batch)
                print(f"  Inserted {len(new_sources_batch)} new back-source domains")
            if site_articles:
                insert_articles(client, site_articles)
                print(f"  Inserted {len(site_articles)} articles")
            if site_back_sources:
                insert_back_sources(client, site_back_sources)
                print(f"  Inserted {len(site_back_sources)} back-source links")
        except Exception as e:
            print(f"  [ERR] Insert failed for {site['name']}: {e}")

        total_articles += len(site_articles)
        total_back_sources += len(site_back_sources)

        # Rate limit: wait between sites
        time.sleep(10)

    # Summary
    print(f"\n=== Done ===")
    print(f"Articles scraped: {total_articles}")
    print(f"Back-sources linked: {total_back_sources}")

    # Verify counts
    try:
        for table in ("sources", "articles", "article_back_sources"):
            result = client.query(f"SELECT count() FROM {table}")
            print(f"  {table}: {result.result_rows[0][0]} rows")
    except Exception as e:
        print(f"  [WARN] Verification query failed: {e}")

    client.close()


# ── Micronews Singapore via Blogger Feed API ─────────────────────────

MICRONEWS_FEED_BASE = "https://www.micronews.site/feeds/posts/default"
MICRONEWS_DOMAIN = "micronews.site"

# Labels to scan for Singapore-relevant articles
MICRONEWS_LABELS = ["Singapore", "news", "economy", "tech", "AI", "work", "life"]

SINGAPORE_KEYWORDS = {"singapore", "sg", "singaporean", "singaporeans", "merlion",
                       "changi", "hdb", "cpf", "mas", "temasek", "gic"}


def _is_singapore_relevant(title: str, summary: str) -> bool:
    """Check if article content mentions Singapore."""
    text = (title + " " + summary).lower()
    return any(kw in text for kw in SINGAPORE_KEYWORDS)


def _fetch_blogger_feed(label: str, max_results: int = 25) -> list[dict]:
    """Fetch articles from Blogger JSON feed API for a given label."""
    url = f"{MICRONEWS_FEED_BASE}/-/{label}?alt=json&max-results={max_results}"
    try:
        resp = httpx.get(url, timeout=15, follow_redirects=True)
        resp.raise_for_status()
        data = resp.json()
    except Exception as e:
        print(f"  [WARN] Feed fetch failed for label '{label}': {e}")
        return []

    entries = data.get("feed", {}).get("entry", [])
    articles = []
    for entry in entries:
        title = entry.get("title", {}).get("$t", "")
        summary = entry.get("summary", {}).get("$t", "")
        published = entry.get("published", {}).get("$t", "")

        # Find the alternate HTML link
        article_url = None
        for link in entry.get("link", []):
            if link.get("rel") == "alternate" and link.get("type") == "text/html":
                article_url = link.get("href")
                break

        if not article_url or not title:
            continue

        # Parse published date
        published_date = None
        if published:
            try:
                published_date = datetime.fromisoformat(published).astimezone(timezone.utc)
            except Exception:
                pass

        articles.append({
            "title": title,
            "summary": summary,
            "url": article_url,
            "published_date": published_date,
        })

    return articles


def scrape_micronews_singapore(limit: int = 25):
    """Scrape Singapore-related articles from Micronews using Blogger feed + Firecrawl."""
    print("\n=== Micronews Singapore Scraper ===")

    # Step 1: Discover Singapore-relevant articles via Blogger feed
    print("\nStep 1: Fetching Blogger feeds...")
    seen_urls = set()
    candidates = []

    for label in MICRONEWS_LABELS:
        entries = _fetch_blogger_feed(label, max_results=50)
        for entry in entries:
            if entry["url"] in seen_urls:
                continue
            seen_urls.add(entry["url"])

            # For the "Singapore" label, all articles are relevant
            # For other labels, filter by keyword
            if label == "Singapore" or _is_singapore_relevant(entry["title"], entry["summary"]):
                candidates.append(entry)
                print(f"  [{label}] {entry['title'][:80]}")

    print(f"\nFound {len(candidates)} Singapore-relevant articles across all labels")
    candidates = candidates[:limit]

    if not candidates:
        print("No articles found.")
        return

    # Step 2: Init clients and dedup against DB
    app = FirecrawlApp()
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

    existing_domains = get_existing_source_domains(client)
    existing_urls = get_existing_article_urls(client)

    # Ensure micronews source exists
    if MICRONEWS_DOMAIN not in existing_domains:
        now = _now()
        source_record = {
            "source_id": uuid.uuid4(),
            "name": "Micronews",
            "domain": MICRONEWS_DOMAIN,
            "logo_url": None,
            "is_credible": 0,
            "community_credibility_pct": None,
            "total_rounds": 0,
            "correctly_voted_rounds": 0,
            "created_at": now,
            "updated_at": now,
        }
        insert_sources(client, [source_record])
        existing_domains[MICRONEWS_DOMAIN] = source_record["source_id"]
        print(f"  Created source: Micronews")

    source_id = existing_domains[MICRONEWS_DOMAIN]

    # Filter out already-scraped URLs
    candidates = [c for c in candidates if c["url"] not in existing_urls]
    print(f"{len(candidates)} new articles to scrape (after dedup)")

    if not candidates:
        print("All articles already in DB.")
        client.close()
        return

    # Step 3: Scrape each article via Firecrawl
    print("\nStep 2: Scraping articles via Firecrawl...")
    scraped_articles = []
    all_back_sources = []
    new_sources_batch = []

    for entry in candidates:
        response = scrape_article(app, entry["url"])
        if not response:
            continue

        markdown = response.markdown or ""
        links = response.links or []

        if not markdown or len(markdown.strip()) < 100:
            print(f"  [SKIP] Too short: {entry['url']}")
            continue

        now = _now()
        article_id = uuid.uuid4()
        tags = generate_tags(entry["title"], markdown)
        article_record = {
            "article_id": article_id,
            "headline": entry["title"],  # Use feed title (more reliable)
            "article_text": markdown,
            "article_url": entry["url"],
            "source_id": source_id,
            "is_synthetic": 0,
            "tags": tags,
            "published_date": entry["published_date"],
            "created_at": now,
            "updated_at": now,
        }
        scraped_articles.append(article_record)
        existing_urls.add(entry["url"])

        # Extract back-sources
        back_srcs = extract_back_sources(links, MICRONEWS_DOMAIN)
        for bs in back_srcs:
            if bs["domain"] not in existing_domains:
                bs_now = _now()
                bs_source = {
                    "source_id": uuid.uuid4(),
                    "name": bs["domain"],
                    "domain": bs["domain"],
                    "logo_url": None,
                    "is_credible": 1 if bs["domain"] in KNOWN_CREDIBLE_DOMAINS else 0,
                    "community_credibility_pct": None,
                    "total_rounds": 0,
                    "correctly_voted_rounds": 0,
                    "created_at": bs_now,
                    "updated_at": bs_now,
                }
                new_sources_batch.append(bs_source)
                existing_domains[bs["domain"]] = bs_source["source_id"]

            all_back_sources.append({
                "article_id": article_id,
                "source_id": existing_domains[bs["domain"]],
                "citation": bs["url"],
            })

        print(f"  Scraped: {entry['title'][:80]}")
        time.sleep(0.5)

    # Step 4: Batch insert
    print("\nStep 3: Inserting into ClickHouse...")
    try:
        if new_sources_batch:
            insert_sources(client, new_sources_batch)
            print(f"  Inserted {len(new_sources_batch)} new back-source domains")
        if scraped_articles:
            insert_articles(client, scraped_articles)
            print(f"  Inserted {len(scraped_articles)} articles")
        if all_back_sources:
            insert_back_sources(client, all_back_sources)
            print(f"  Inserted {len(all_back_sources)} back-source links")
    except Exception as e:
        print(f"  [ERR] Insert failed: {e}")

    # Summary
    print(f"\n=== Micronews Singapore Done ===")
    print(f"Articles: {len(scraped_articles)}")
    print(f"Back-sources: {len(all_back_sources)}")

    try:
        for table in ("sources", "articles", "article_back_sources"):
            result = client.query(f"SELECT count() FROM {table}")
            print(f"  {table}: {result.result_rows[0][0]} rows")
    except Exception as e:
        print(f"  [WARN] Verification query failed: {e}")

    client.close()


# ── Coconuts Singapore COVID Satire Scraper ───────────────────────────

COCONUTS_DOMAIN = "coconuts.co"
COCONUTS_BASE = "https://coconuts.co/singapore"

# Search terms to discover COVID-related humorous/satirical articles
COCONUTS_COVID_SEARCHES = [
    "COVID memes satire humor Singapore",
    "COVID coronavirus circuit breaker pandemic Singapore",
    "COVID Singapore vaccine fake news parody",
    "COVID Singapore migrant workers lockdown funny",
]

COVID_KEYWORDS = {
    "covid", "coronavirus", "pandemic", "circuit breaker", "lockdown",
    "safe distancing", "tracetogether", "dorscon", "vaccine", "vaccination",
    "quarantine", "shn", "stay home", "mask", "swab",
}


def _is_covid_related(url: str, title: str = "", description: str = "") -> bool:
    """Check if a URL/title/description is COVID-related."""
    text = (url + " " + title + " " + description).lower()
    return any(kw in text for kw in COVID_KEYWORDS)


def _discover_coconuts_covid_urls(app: FirecrawlApp, limit: int) -> list[dict]:
    """Discover COVID-related article URLs from Coconuts Singapore via Firecrawl map."""
    seen = set()
    results = []

    for query in COCONUTS_COVID_SEARCHES:
        try:
            map_result = app.map(COCONUTS_BASE, search=query, limit=50)
            if not map_result or not map_result.links:
                continue
            for link in map_result.links:
                url = link.url
                if url in seen:
                    continue
                seen.add(url)
                title = getattr(link, "title", "") or ""
                desc = getattr(link, "description", "") or ""
                if _is_covid_related(url, title, desc):
                    results.append({"url": url, "title": title, "description": desc})
        except Exception as e:
            print(f"  [WARN] map failed for query '{query}': {e}")
            if "rate limit" in str(e).lower():
                print("  Waiting 30s for rate limit reset...")
                time.sleep(30)
        time.sleep(2)

    # Also add known URLs from our research that map might miss
    known_covid_urls = [
        "https://coconuts.co/singapore/news/sequestered-and-scared-singaporeans-endure-through-the-power-of-memes",
        "https://coconuts.co/singapore/lifestyle/dear-covid-19-singaporeans-pandemic-memories-saved-in-diary-entries-videos-by-project",
        "https://coconuts.co/singapore/news/covid-19-singapore-crests-1000-daily-cases-for-first-time-this-year",
        "https://coconuts.co/singapore/news/pandemic-hit-hawkers-to-receive-s400-in-gas-rebates-citygas",
        "https://coconuts.co/singapore/news/report-forged-singapore-vaccine-certificates-part-of-exploding-digital-black-market",
        "https://coconuts.co/singapore/news/infamous-singapore-anti-mask-mbs-lady-jailed-16-weeks",
        "https://coconuts.co/singapore/news/prime-minister-lee-hsien-loong-tests-positive-for-covid-19-after-international-work-trips",
    ]
    for url in known_covid_urls:
        if url not in seen:
            seen.add(url)
            results.append({"url": url, "title": "", "description": ""})

    print(f"  Discovered {len(results)} COVID-related URLs")
    return results[:limit]


def scrape_coconuts_covid(limit: int = 30):
    """Scrape COVID-19 satirical/humor articles from Coconuts Singapore."""
    print("\n=== Coconuts Singapore COVID Satire Scraper ===")

    app = FirecrawlApp()
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

    existing_domains = get_existing_source_domains(client)
    existing_urls = get_existing_article_urls(client)

    # Ensure Coconuts source exists (marked not credible — humor/irreverent outlet)
    if COCONUTS_DOMAIN not in existing_domains:
        now = _now()
        source_record = {
            "source_id": uuid.uuid4(),
            "name": "Coconuts Singapore",
            "domain": COCONUTS_DOMAIN,
            "logo_url": None,
            "is_credible": 0,
            "community_credibility_pct": None,
            "total_rounds": 0,
            "correctly_voted_rounds": 0,
            "created_at": now,
            "updated_at": now,
        }
        insert_sources(client, [source_record])
        existing_domains[COCONUTS_DOMAIN] = source_record["source_id"]
        print("  Created source: Coconuts Singapore")

    source_id = existing_domains[COCONUTS_DOMAIN]

    # Step 1: Discover URLs
    print("\nStep 1: Discovering COVID article URLs...")
    candidates = _discover_coconuts_covid_urls(app, limit)

    # Dedup against DB
    candidates = [c for c in candidates if c["url"] not in existing_urls]
    print(f"  {len(candidates)} new articles to scrape (after dedup)")

    if not candidates:
        print("All articles already in DB.")
        client.close()
        return

    # Step 2: Scrape each article
    print("\nStep 2: Scraping articles via Firecrawl...")
    scraped_articles = []
    all_back_sources = []
    new_sources_batch = []

    for entry in candidates:
        response = scrape_article(app, entry["url"])
        if not response:
            continue

        markdown = response.markdown or ""
        links = response.links or []

        if not markdown or len(markdown.strip()) < 100:
            print(f"  [SKIP] Too short: {entry['url']}")
            continue

        # Use metadata title if feed title is empty
        headline = entry.get("title") or ""
        if not headline:
            meta = getattr(response, "metadata", None)
            if meta:
                headline = getattr(meta, "title", "") or getattr(meta, "ogTitle", "") or ""
        if not headline:
            # Fallback: first markdown heading
            for line in markdown.split("\n"):
                stripped = line.strip()
                if stripped.startswith("# ") and not stripped.startswith("##"):
                    headline = stripped[2:].strip()
                    break
        if not headline:
            print(f"  [SKIP] No headline: {entry['url']}")
            continue

        # Parse date from metadata
        published_date = None
        meta = getattr(response, "metadata", None)
        if meta:
            # Coconuts uses article:published_time in OG tags
            pub_str = getattr(meta, "article:published_time", None)
            if pub_str:
                try:
                    published_date = datetime.fromisoformat(pub_str).astimezone(timezone.utc)
                except Exception:
                    pass

        now = _now()
        article_id = uuid.uuid4()
        tags = generate_tags(headline, markdown)
        article_record = {
            "article_id": article_id,
            "headline": headline,
            "article_text": markdown,
            "article_url": entry["url"],
            "source_id": source_id,
            "is_synthetic": 0,
            "tags": tags,
            "published_date": published_date,
            "created_at": now,
            "updated_at": now,
        }
        scraped_articles.append(article_record)
        existing_urls.add(entry["url"])

        # Extract back-sources
        back_srcs = extract_back_sources(links, COCONUTS_DOMAIN)
        for bs in back_srcs:
            if bs["domain"] not in existing_domains:
                bs_now = _now()
                bs_source = {
                    "source_id": uuid.uuid4(),
                    "name": bs["domain"],
                    "domain": bs["domain"],
                    "logo_url": None,
                    "is_credible": 1 if bs["domain"] in KNOWN_CREDIBLE_DOMAINS else 0,
                    "community_credibility_pct": None,
                    "total_rounds": 0,
                    "correctly_voted_rounds": 0,
                    "created_at": bs_now,
                    "updated_at": bs_now,
                }
                new_sources_batch.append(bs_source)
                existing_domains[bs["domain"]] = bs_source["source_id"]

            all_back_sources.append({
                "article_id": article_id,
                "source_id": existing_domains[bs["domain"]],
                "citation": bs["url"],
            })

        print(f"  Scraped: {headline[:80]}")
        time.sleep(0.5)

    # Step 3: Batch insert
    print("\nStep 3: Inserting into ClickHouse...")
    try:
        if new_sources_batch:
            insert_sources(client, new_sources_batch)
            print(f"  Inserted {len(new_sources_batch)} new back-source domains")
        if scraped_articles:
            insert_articles(client, scraped_articles)
            print(f"  Inserted {len(scraped_articles)} articles")
        if all_back_sources:
            insert_back_sources(client, all_back_sources)
            print(f"  Inserted {len(all_back_sources)} back-source links")
    except Exception as e:
        print(f"  [ERR] Insert failed: {e}")

    # Summary
    print(f"\n=== Coconuts COVID Scraper Done ===")
    print(f"Articles: {len(scraped_articles)}")
    print(f"Back-sources: {len(all_back_sources)}")

    try:
        for table in ("sources", "articles", "article_back_sources"):
            result = client.query(f"SELECT count() FROM {table}")
            print(f"  {table}: {result.result_rows[0][0]} rows")
    except Exception as e:
        print(f"  [WARN] Verification query failed: {e}")

    client.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Scrape news sites into ClickHouse")
    subparsers = parser.add_subparsers(dest="command")

    # Default: scrape all sites
    all_parser = subparsers.add_parser("all", help="Scrape all configured sites")
    all_parser.add_argument("--limit", type=int, default=ARTICLES_PER_SITE)
    all_parser.add_argument("--sites", nargs="*")

    # Micronews Singapore
    mn_parser = subparsers.add_parser("micronews-sg", help="Scrape Singapore articles from Micronews")
    mn_parser.add_argument("--limit", type=int, default=25)

    # Coconuts Singapore COVID satire
    cc_parser = subparsers.add_parser("coconuts-covid", help="Scrape COVID satire from Coconuts Singapore")
    cc_parser.add_argument("--limit", type=int, default=30)

    args = parser.parse_args()

    if args.command == "micronews-sg":
        scrape_micronews_singapore(limit=args.limit)
    elif args.command == "coconuts-covid":
        scrape_coconuts_covid(limit=args.limit)
    else:
        scrape_all(
            articles_per_site=getattr(args, "limit", ARTICLES_PER_SITE),
            site_filter=getattr(args, "sites", None),
        )
