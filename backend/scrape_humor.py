"""One-off: scrape humorous/satirical Singapore articles into ClickHouse."""

import time
import uuid
from datetime import datetime, timezone

from firecrawl import FirecrawlApp
from scrape import (
    get_clickhouse_client, setup_clickhouse_tables,
    get_existing_source_domains, get_existing_article_urls,
    insert_sources, insert_articles, insert_back_sources,
    extract_back_sources, KNOWN_CREDIBLE_DOMAINS,
)

def _now():
    return datetime.now(timezone.utc)

# Articles to scrape: (url, source_name, source_domain)
HUMOR_ARTICLES = [
    # The Onion - Singapore
    ("https://theonion.com/singapore-to-end-free-covid-19-treatment-to-those-unva-1848034764/", "The Onion", "theonion.com"),
    ("https://theonion.com/singapore-approves-first-lab-grilled-chicken-1845807358/", "The Onion", "theonion.com"),
    ("https://theonion.com/world-leaders-hope-singapore-summit-will-lead-to-north-1826739714/", "The Onion", "theonion.com"),
    ("https://theonion.com/trump-announces-north-korea-summit-will-be-in-singapore-1826009884/", "The Onion", "theonion.com"),
    ("https://theonion.com/every-person-in-high-end-singapore-casino-either-carryi-1831045453/", "The Onion", "theonion.com"),
    # Coconuts Singapore - humor/memes/bizarre (non-COVID)
    ("https://coconuts.co/singapore/news/lowcost-cosplay-guy-releases-funnier-masterpieces-including-cosplays-joseph-schooling", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/features/masters-of-dank-a-round-table-session-with-the-people-behind-singapores-top-meme-pages", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/features/meme-wars-how-a-young-undergraduate-tried-to-single-handedly-take-on-local-meme-pages-and-lost", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/singapores-environment-ministry-gives-sustainability-a-paws-itive-spin-with-cat-memes-videos-mse-reels", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/weird-flex-but-ok-privileged-singapore-mother-son-duo-boast-three-day-long-plane-ride-to-collect-air-miles-video", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/down-the-memehole-exploding-hatch-delights-singapore-meme-bukit-batok-manhole", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/kim-kardashians-met-look-cosplayed-on-the-cheap-by-paya-lebar-mall-photos-quarter", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/hes-illiterate-hot-mic-picks-up-parliament-trash-talking-internet-pretty-sure-who-did-it-video", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/kiss-my-putt-singapore-golfer-gets-interrupted-by-mansplainer-for-2-hours-on-swing-video", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/wedding-nightmare-singapore-newlyweds-slam-wedding-videographer-for-super-overexposed-footage", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/coughing-crusader-on-the-loose-singaporean-chased-by-aggressive-man-at-city-square-mall", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/are-we-related-tiktok-user-claims-singaporeans-and-nigerians-have-the-same-accents", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/singapore-just-found-its-own-yeezy-just-biking-around-the-town-video-kanye-west", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/civet-falls-through-ceiling-into-singapore-condo-hides-in-washing-machine", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/mischievous-macaque-munches-on-tablet-to-ntu-students-great-sadness", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/lady-and-the-glamp-singapore-outfit-slams-snobbish-customer-who-complained-about-filthy-mess-photos-glamping-society", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/from-congress-to-carnival-tiktoks-chief-chew-shou-zi-spotted-enjoying-bumper-car-ride-in-vivocity-video-ceo", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/news/singapore-students-appeal-to-retake-exam-botched-by-horrendous-accents-n-level-listening-comprehension", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/features/singapores-first-virtual-modeling-agency-struts-into-the-fashion-world", "Coconuts Singapore", "coconuts.co"),
    ("https://coconuts.co/singapore/lifestyle/coconuts-singapore-looks-back-at-10-influencer-dramas-that-rocked-the-city", "Coconuts Singapore", "coconuts.co"),
    # Stomp - satirical coverage
    ("https://www.stomp.sg/singapore-seen/the-daily-show-makes-fun-of-singapores-olympic-medal-tally-at-ronny-chiengs-expense", "Stomp", "stomp.sg"),
    # VICE Asia - satire in Singapore
    ("https://www.vice.com/en/article/singapore-social-satire-pressing-times-instagram-viral/", "VICE Asia", "vice.com"),
]


def main():
    print("=== Humor/Satire Article Scraper ===\n")

    app = FirecrawlApp()
    client = get_clickhouse_client()
    setup_clickhouse_tables(client)

    existing_domains = get_existing_source_domains(client)
    existing_urls = get_existing_article_urls(client)

    # Dedup
    to_scrape = [(url, name, domain) for url, name, domain in HUMOR_ARTICLES if url not in existing_urls]
    print(f"{len(to_scrape)} new articles to scrape (after dedup)\n")

    scraped_articles = []
    all_back_sources = []
    new_sources = []

    for url, source_name, source_domain in to_scrape:
        # Ensure source exists
        if source_domain not in existing_domains:
            now = _now()
            src = {
                "source_id": uuid.uuid4(),
                "name": source_name,
                "domain": source_domain,
                "logo_url": None,
                "is_credible": 0,  # All humor/satire sources marked not credible
                "community_credibility_pct": None,
                "total_rounds": 0,
                "correctly_voted_rounds": 0,
                "created_at": now,
                "updated_at": now,
            }
            new_sources.append(src)
            existing_domains[source_domain] = src["source_id"]
            print(f"  New source: {source_name} ({source_domain})")

        source_id = existing_domains[source_domain]

        # Scrape
        try:
            response = app.scrape(url, formats=["markdown", "links"])
        except Exception as e:
            print(f"  [WARN] scrape failed for {url}: {e}")
            if "rate limit" in str(e).lower():
                print("  Waiting 30s...")
                time.sleep(30)
                try:
                    response = app.scrape(url, formats=["markdown", "links"])
                except Exception:
                    continue
            else:
                continue

        markdown = response.markdown or ""
        links = response.links or []

        if len(markdown.strip()) < 100:
            print(f"  [SKIP] Too short: {url}")
            continue

        # Get headline from metadata or markdown
        headline = ""
        meta = getattr(response, "metadata", None)
        if meta:
            headline = getattr(meta, "ogTitle", "") or getattr(meta, "title", "") or ""
        if not headline:
            for line in markdown.split("\n"):
                s = line.strip()
                if s.startswith("# ") and not s.startswith("##"):
                    headline = s[2:].strip()
                    break
        if not headline:
            for line in markdown.split("\n"):
                s = line.strip()
                if s and not s.startswith("![") and not s.startswith("http"):
                    headline = s[:200]
                    break
        if not headline:
            print(f"  [SKIP] No headline: {url}")
            continue

        # Clean up headline
        headline = headline.split(" | ")[0].split(" - The Onion")[0].strip()

        now = _now()
        article_id = uuid.uuid4()
        scraped_articles.append({
            "article_id": article_id,
            "headline": headline,
            "article_text": markdown,
            "article_url": url,
            "source_id": source_id,
            "is_synthetic": 0,
            "published_date": None,
            "created_at": now,
            "updated_at": now,
        })
        existing_urls.add(url)

        # Back-sources
        back_srcs = extract_back_sources(links, source_domain)
        for bs in back_srcs:
            if bs["domain"] not in existing_domains:
                bs_now = _now()
                bs_src = {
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
                new_sources.append(bs_src)
                existing_domains[bs["domain"]] = bs_src["source_id"]

            all_back_sources.append({
                "article_id": article_id,
                "source_id": existing_domains[bs["domain"]],
                "citation": bs["url"],
            })

        print(f"  Scraped: {headline[:80]}")
        time.sleep(0.5)

    # Insert
    print(f"\nInserting into ClickHouse...")
    try:
        if new_sources:
            insert_sources(client, new_sources)
            print(f"  {len(new_sources)} new sources")
        if scraped_articles:
            insert_articles(client, scraped_articles)
            print(f"  {len(scraped_articles)} articles")
        if all_back_sources:
            insert_back_sources(client, all_back_sources)
            print(f"  {len(all_back_sources)} back-source links")
    except Exception as e:
        print(f"  [ERR] Insert failed: {e}")

    # Summary
    print(f"\n=== Done ===")
    print(f"Articles: {len(scraped_articles)}, Back-sources: {len(all_back_sources)}")
    for table in ("sources", "articles", "article_back_sources"):
        result = client.query(f"SELECT count() FROM {table}")
        print(f"  {table}: {result.result_rows[0][0]} rows")
    client.close()


if __name__ == "__main__":
    main()
