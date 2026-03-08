"""Main recursive BFS scraping engine."""

from __future__ import annotations

import json
import time
import uuid
from collections import deque
from pathlib import Path
from urllib.parse import urlparse

from scraper.agents.crew import build_extraction_crew
from scraper.agents.domain_structure import (
    DomainStructureCache,
    analyze_domain_structure,
    capture_network_responses,
    format_structure_context,
)
from scraper.agents.llm_config import get_llms
from scraper.config import ScraperSettings
from scraper.db.neo4j import GraphDBController
from scraper.db.sqlite import (
    create_scrape_run,
    get_source_id_by_domain,
    init_db,
    insert_article,
    insert_scrape_log,
    insert_source,
    update_scrape_run,
)
from scraper.scraping.fetcher import scrape_page_full
from scraper.scraping.router import determine_llm_route

IGNORE_DOMAINS = ["facebook.com", "twitter.com", "wikipedia.org", "google.com"]

_BLUE = "\033[94m"
_GREEN = "\033[92m"
_YELLOW = "\033[93m"
_RED = "\033[91m"
_DIM = "\033[2m"
_BOLD = "\033[1m"
_RESET = "\033[0m"


def _log(icon: str, msg: str, color: str = "") -> None:
    print(f"{color}{icon}  {msg}{_RESET}")


def _parse_otlp_headers(raw_headers: str) -> dict[str, str]:
    """Parse OTLP headers from JSON or key=value pairs."""
    if not raw_headers.strip():
        return {}

    try:
        parsed = json.loads(raw_headers)
    except json.JSONDecodeError:
        parsed = None

    if isinstance(parsed, dict):
        return {str(key): str(value) for key, value in parsed.items()}

    headers: dict[str, str] = {}
    for part in raw_headers.split(","):
        key, separator, value = part.partition("=")
        if separator and key.strip():
            headers[key.strip()] = value.strip()
    return headers


def run_scraper(seed_url: str, settings: ScraperSettings) -> None:
    run_start = time.time()

    # Initialize observability via OpenTelemetry / OpenLit.
    _log("📡", "Initializing OpenLit observability...", _DIM)
    import openlit

    if settings.otlp_endpoint:
        otlp_headers = _parse_otlp_headers(settings.otlp_headers)
        openlit.init(
            otlp_endpoint=settings.otlp_endpoint,
            otlp_headers=otlp_headers or None,
            application_name=settings.observability_service_name,
            environment=settings.observability_environment,
        )
        _log("✅", f"Observability → custom OTLP ({settings.otlp_endpoint})", _GREEN)
    elif settings.langfuse_secret_key and settings.langfuse_public_key:
        import base64

        # LangFuse OTLP endpoint uses Basic auth: public_key:secret_key
        auth_token = base64.b64encode(
            f"{settings.langfuse_public_key}:{settings.langfuse_secret_key}".encode()
        ).decode()
        otlp_endpoint = f"{settings.langfuse_base_url}/api/public/otel"
        otlp_headers = {"Authorization": f"Basic {auth_token}"}

        openlit.init(
            otlp_endpoint=otlp_endpoint,
            otlp_headers=otlp_headers,
            application_name=settings.observability_service_name,
            environment=settings.observability_environment,
        )
        _log("✅", f"Observability → LangFuse OTLP ({otlp_endpoint})", _GREEN)
    else:
        openlit.init(
            application_name=settings.observability_service_name,
            environment=settings.observability_environment,
        )
        _log("⚠️", "No OTLP exporter configured — traces stay local only", _YELLOW)

    # Ensure data directory exists
    Path(settings.sqlite_db_path).parent.mkdir(parents=True, exist_ok=True)

    _log("🗄️", f"Connecting SQLite → {settings.sqlite_db_path}", _DIM)
    conn = init_db(settings.sqlite_db_path)

    graph: GraphDBController | None = None
    if settings.neo4j_uri:
        _log("🔗", f"Connecting Neo4j → {settings.neo4j_uri}", _DIM)
        try:
            graph = GraphDBController(settings.neo4j_uri, settings.neo4j_username, settings.neo4j_password, settings.neo4j_database)
            graph.initialize_schema()
            _log("✅", "Neo4j schema initialized", _GREEN)
        except Exception as exc:
            _log("⚠️", f"Neo4j unavailable (instance paused?) — continuing without graph DB: {exc}", _YELLOW)
            graph = None
    else:
        _log("⚠️", "Neo4j URI not configured — skipping graph DB", _YELLOW)

    _log("🤖", "Loading LLM tiers...", _DIM)
    llms = get_llms(settings)
    _log("✅", "LLMs ready (Tier 1: Scout, Tier 2: Core, Tier 3: GLM Specialist)", _GREEN)

    structure_cache = DomainStructureCache(settings.domain_cache_dir)

    run_id = str(uuid.uuid4())
    create_scrape_run(conn, run_id, seed_url, settings.max_depth)

    print()
    _log("🚀", f"Starting scrape run {run_id[:8]}...", _BOLD)
    _log("🌱", f"Seed: {seed_url}", _BLUE)
    _log("📏", f"Max depth: {settings.max_depth}", _BLUE)
    print(f"{_DIM}{'─' * 70}{_RESET}")

    queue: deque[tuple[str, int]] = deque([(seed_url, 0)])
    visited: set[str] = set()
    articles_scraped = 0
    failed_count = 0
    skipped_count = 0

    try:
        while queue:
            current_url, depth = queue.popleft()

            if current_url in visited or depth > settings.max_depth:
                skipped_count += 1
                continue

            if any(domain in current_url for domain in IGNORE_DOMAINS):
                _log("⏭️", f"Skipping ignored domain: {urlparse(current_url).netloc}", _DIM)
                skipped_count += 1
                continue

            visited.add(current_url)

            print()
            _log(
                "🔍",
                f"[depth={depth}/{settings.max_depth}] [queued={len(queue)}] "
                f"[scraped={articles_scraped}] {current_url}",
                _BOLD,
            )

            # 1. Fetch page (with raw HTML for domain structure analysis)
            t0 = time.time()
            _log("🌐", "Fetching page...", _DIM)
            raw_text, raw_links, raw_html = scrape_page_full(current_url)
            fetch_ms = int((time.time() - t0) * 1000)

            if not raw_text:
                _log("❌", f"Failed to fetch or empty page ({fetch_ms}ms)", _RED)
                failed_count += 1
                insert_scrape_log(
                    conn,
                    log_id=str(uuid.uuid4()),
                    run_id=run_id,
                    url=current_url,
                    depth=depth,
                    status="failed",
                    error_message="Failed to fetch or empty page",
                )
                continue

            word_count = len(raw_text.split())
            _log(
                "✅",
                f"Fetched ({fetch_ms}ms) — {word_count} words, {len(raw_links)} external links",
                _GREEN,
            )

            # 1b. Domain structure analysis (once per domain)
            structure_ctx = ""
            try:
                if structure_cache.has_cache(current_url) and not structure_cache.is_stale(
                    current_url, settings.domain_cache_max_age_days
                ):
                    cached = structure_cache.load_cache(current_url)
                    if cached and cached.get("confidence", 0) > 0.3:
                        structure_ctx = format_structure_context(cached)
                        _log("📐", "Domain structure: cache hit", _DIM)
                elif raw_html:
                    _log("📐", "Domain structure: analyzing (first time for this domain)...", _DIM)
                    network_responses = capture_network_responses(current_url)
                    # Use tier_1 (ChatOpenAI) which supports .invoke()
                    structure = analyze_domain_structure(
                        raw_html, current_url, llms["tier_1"], network_responses
                    )
                    if structure:
                        structure_cache.save_cache(current_url, structure)
                        structure_ctx = format_structure_context(structure)
                        _log("✅", f"Domain structure cached (confidence: {structure.get('confidence', '?')})", _GREEN)
                    else:
                        _log("⚠️", "Domain structure analysis failed — proceeding without", _YELLOW)
            except Exception as exc:
                _log("⚠️", f"Domain structure analysis error — proceeding without: {exc}", _YELLOW)

            # 2. Tier 1: Scout language detection
            t0 = time.time()
            _log("🗣️", "Tier 1 Scout → detecting language...", _DIM)
            scout_prompt = (
                "Detect the language of this text. Reply ONLY with the language name "
                f"(e.g., English, Malay, Tamil, Chinese): {raw_text[:1000]}"
            )
            try:
                scout_response = llms["tier_1"].invoke(scout_prompt)
                detected_language = scout_response.content.strip() if scout_response.content else "English"
            except Exception as exc:
                _log("⚠️", f"Scout LLM failed ({exc}) — defaulting to English", _YELLOW)
                detected_language = "English"

            llm_route = determine_llm_route(raw_text, detected_language)
            scout_ms = int((time.time() - t0) * 1000)

            route_label = "Tier 3 GLM (cloud)" if llm_route == "tier_3_glm" else "Tier 2 Qwen (local)"
            _log(
                "✅",
                f"Language: {detected_language} → Routed to {route_label} ({scout_ms}ms)",
                _GREEN,
            )

            # 3. Agentic extraction (Tier 2 or 3)
            t0 = time.time()
            _log("🧠", "CrewAI agents working (Extractor + Citation Detective)...", _YELLOW)
            crew = build_extraction_crew(
                raw_text, raw_links, llm_route, llms,
                source_url=current_url,
                structure_context=structure_ctx,
                domain_cache_dir=settings.domain_cache_dir,
            )
            try:
                result = crew.kickoff()
            except Exception as exc:
                crew_ms = int((time.time() - t0) * 1000)
                _log("❌", f"CrewAI failed ({crew_ms / 1000:.1f}s): {exc}", _RED)
                failed_count += 1
                insert_scrape_log(
                    conn,
                    log_id=str(uuid.uuid4()),
                    run_id=run_id,
                    url=current_url,
                    depth=depth,
                    status="crew_error",
                    llm_route=llm_route,
                    detected_language=detected_language,
                    error_message=str(exc),
                )
                continue

            crew_ms = int((time.time() - t0) * 1000)
            crew_secs = crew_ms / 1000

            try:
                extraction_data = json.loads(result.tasks_output[0].raw)
                cited_urls = json.loads(result.tasks_output[1].raw)
            except (json.JSONDecodeError, IndexError) as exc:
                _log("❌", f"Failed to parse agent output ({crew_secs:.1f}s): {exc}", _RED)
                failed_count += 1
                insert_scrape_log(
                    conn,
                    log_id=str(uuid.uuid4()),
                    run_id=run_id,
                    url=current_url,
                    depth=depth,
                    status="parse_error",
                    llm_route=llm_route,
                    detected_language=detected_language,
                    error_message=str(exc),
                )
                continue

            # Normalize cited_urls to a flat list of URL strings
            if isinstance(cited_urls, dict):
                cited_urls = next(
                    (v for v in cited_urls.values() if isinstance(v, list)), []
                )
            cited_urls = [
                str(u) for u in cited_urls
                if isinstance(u, str) and u.startswith("http")
            ]

            headline = extraction_data.get("headline", "Unknown")
            content = extraction_data.get("content", "")

            _log(
                "✅",
                f"Agents done ({crew_secs:.1f}s) — headline: \"{headline[:60]}\"",
                _GREEN,
            )
            _log("📎", f"Citations found: {len(cited_urls)}", _BLUE)

            # 4. Save to Neo4j
            if graph is not None:
                _log("💾", "Saving to Neo4j...", _DIM)
                graph.add_article_and_citations(
                    source_url=current_url,
                    headline=headline,
                    content=content,
                    language=detected_language,
                    cited_urls=cited_urls,
                    external_links=raw_links,
                )

            # 5. Save to SQLite
            _log("💾", "Saving to SQLite...", _DIM)
            article_id = str(uuid.uuid4())
            domain = urlparse(current_url).netloc
            source_id = get_source_id_by_domain(conn, domain)
            if source_id is None:
                source_id = str(uuid.uuid4())
                insert_source(conn, source_id, domain, domain, is_credible=True)
            insert_article(
                conn,
                article_id=article_id,
                headline=headline,
                article_text=content,
                article_url=current_url,
                source_id=source_id,
            )
            articles_scraped += 1

            insert_scrape_log(
                conn,
                log_id=str(uuid.uuid4()),
                run_id=run_id,
                url=current_url,
                depth=depth,
                status="success",
                llm_route=llm_route,
                detected_language=detected_language,
            )

            _log("✅", f"Saved article #{articles_scraped} ({domain})", _GREEN)

            # 6. Enqueue cited URLs
            new_enqueued = 0
            for cite_url in cited_urls:
                if cite_url not in visited:
                    queue.append((cite_url, depth + 1))
                    new_enqueued += 1

            if new_enqueued:
                _log("📥", f"Enqueued {new_enqueued} new URLs (queue size: {len(queue)})", _BLUE)

        # ── Run complete ──────────────────────────────────────────────
        elapsed = time.time() - run_start
        update_scrape_run(conn, run_id, status="completed", articles_scraped=articles_scraped)

        print(f"\n{_DIM}{'─' * 70}{_RESET}")
        _log("🏁", f"Scrape run {run_id[:8]} completed in {elapsed:.1f}s", _BOLD + _GREEN)
        print(f"    {'Articles scraped:':<24} {articles_scraped}")
        print(f"    {'Failed/parse errors:':<24} {failed_count}")
        print(f"    {'Skipped (visited/ignored):':<24} {skipped_count}")
        print(f"    {'Total URLs visited:':<24} {len(visited)}")
        print(f"    {'SQLite DB:':<24} {settings.sqlite_db_path}")

    except Exception as exc:
        elapsed = time.time() - run_start
        update_scrape_run(conn, run_id, status="failed", articles_scraped=articles_scraped)
        _log("💥", f"Scrape run FAILED after {elapsed:.1f}s: {exc}", _RED + _BOLD)
        raise
    finally:
        if graph is not None:
            graph.close()
        conn.close()
