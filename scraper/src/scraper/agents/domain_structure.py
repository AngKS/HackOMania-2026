"""Domain structure analysis and caching for consistent article extraction."""

from __future__ import annotations

import json
import logging
import random
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

logger = logging.getLogger(__name__)


class DomainStructureCache:
    """File-based cache mapping domains to their HTML structure (CSS selectors)."""

    def __init__(self, cache_dir: str = "data/domain_structures") -> None:
        self._cache_dir = Path(cache_dir)
        self._cache_dir.mkdir(parents=True, exist_ok=True)

    def _domain_key(self, url: str) -> str:
        domain = urlparse(url).netloc.lower()
        if domain.startswith("www."):
            domain = domain[4:]
        return domain

    def _cache_path(self, url: str) -> Path:
        return self._cache_dir / f"{self._domain_key(url)}.json"

    def has_cache(self, url: str) -> bool:
        return self._cache_path(url).exists()

    def load_cache(self, url: str) -> dict | None:
        path = self._cache_path(url)
        if not path.exists():
            return None
        try:
            return json.loads(path.read_text())
        except (json.JSONDecodeError, OSError):
            logger.warning("Failed to load domain cache for %s", url)
            return None

    def save_cache(self, url: str, structure: dict) -> None:
        path = self._cache_path(url)
        path.write_text(json.dumps(structure, indent=2, ensure_ascii=False))

    def is_stale(self, url: str, max_age_days: int = 30) -> bool:
        data = self.load_cache(url)
        if data is None:
            return True
        try:
            analyzed_at = datetime.fromisoformat(data["analyzed_at"])
            age = datetime.now(timezone.utc) - analyzed_at
            return age.days > max_age_days
        except (KeyError, ValueError):
            return True


_ANALYSIS_PROMPT = """\
You are a web structure analyst. Given the HTML snippet below from a news article page, \
identify the CSS selectors for the main content regions.

URL: {url}

HTML (truncated):
```html
{html_snippet}
```

{network_section}

Respond with ONLY a valid JSON object (no markdown fencing) with this exact schema:
{{
  "page_type": "standard_article" or "spa" or "unknown",
  "selectors": {{
    "headline": "CSS selector for the article headline/title",
    "article_body": "CSS selector for the main article text container",
    "byline": "CSS selector for the author/byline",
    "publish_date": "CSS selector for the publish date element",
    "citation_links": "CSS selector for links within article body",
    "navigation": "CSS selector for nav elements to exclude",
    "ads": "CSS selector for ad elements to exclude"
  }},
  "citation_pattern": "inline_links" or "footnotes" or "end_of_article" or "none",
  "api_endpoints": [
    {{
      "pattern": "URL pattern if an API endpoint was detected",
      "content_type": "application/json",
      "notes": "What data this endpoint serves"
    }}
  ],
  "notes": "Any useful observations about this domain's structure",
  "confidence": 0.0 to 1.0
}}

If no API endpoints were detected, return an empty list for api_endpoints.
"""


def analyze_domain_structure(
    raw_html: str,
    url: str,
    llm: object,
    network_responses: list[dict] | None = None,
) -> dict | None:
    """Use an LLM to analyze a domain's HTML structure and return a cache-ready dict."""
    # Truncate HTML: keep head + first chunk of body
    head_end = raw_html.lower().find("</head>")
    if head_end > 0:
        head_section = raw_html[: head_end + 7]
    else:
        head_section = ""

    body_start = raw_html.lower().find("<body")
    if body_start > 0:
        body_section = raw_html[body_start : body_start + 6000]
    else:
        body_section = raw_html[:6000]

    html_snippet = (head_section + "\n...\n" + body_section)[:8000]

    network_section = ""
    if network_responses:
        entries = json.dumps(network_responses[:10], indent=2, ensure_ascii=False)
        network_section = (
            f"Network responses intercepted (JSON API calls):\n```json\n{entries}\n```\n"
            "If any of these serve article content, include them in api_endpoints."
        )

    prompt = _ANALYSIS_PROMPT.format(
        url=url,
        html_snippet=html_snippet,
        network_section=network_section,
    )

    try:
        response = llm.invoke(prompt)
        content = response.content.strip()
        # Strip markdown fencing if present
        if content.startswith("```"):
            content = content.split("\n", 1)[1]
            if content.endswith("```"):
                content = content[:-3]
            content = content.strip()

        structure = json.loads(content)
    except (json.JSONDecodeError, Exception) as exc:
        logger.warning("Domain structure analysis failed for %s: %s", url, exc)
        return None

    domain = urlparse(url).netloc.lower()
    if domain.startswith("www."):
        domain = domain[4:]

    return {
        "domain": domain,
        "analyzed_url": url,
        "analyzed_at": datetime.now(timezone.utc).isoformat(),
        "version": 1,
        "page_type": structure.get("page_type", "unknown"),
        "selectors": structure.get("selectors", {}),
        "citation_pattern": structure.get("citation_pattern", "none"),
        "api_endpoints": structure.get("api_endpoints", []),
        "notes": structure.get("notes", ""),
        "confidence": structure.get("confidence", 0.5),
        "sample_count": 1,
    }


_USER_AGENTS = [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
]


def _human_browse(page) -> None:
    """Simulate human-like browsing behavior on an already-loaded page."""
    # Initial pause — human reads the top of the page
    time.sleep(random.uniform(1.5, 3.0))

    # Random mouse movement to a "reading" position
    page.mouse.move(
        random.randint(300, 800),
        random.randint(200, 400),
    )
    time.sleep(random.uniform(0.3, 0.8))

    viewport_height = page.viewport_size["height"] if page.viewport_size else 1080
    total_scrolled = 0
    max_scroll = viewport_height * random.randint(5, 8)

    while total_scrolled < max_scroll:
        # Vary scroll behavior — sometimes fast skim, sometimes slow read
        behavior = random.random()

        if behavior < 0.5:
            # Normal scroll — moderate pace
            scroll_amount = random.randint(200, 450)
            page.mouse.wheel(0, scroll_amount)
            total_scrolled += scroll_amount
            time.sleep(random.uniform(0.6, 1.8))
        elif behavior < 0.75:
            # Fast skim — quick successive scrolls
            for _ in range(random.randint(2, 4)):
                scroll_amount = random.randint(300, 600)
                page.mouse.wheel(0, scroll_amount)
                total_scrolled += scroll_amount
                time.sleep(random.uniform(0.1, 0.3))
            # Pause after skimming
            time.sleep(random.uniform(1.0, 2.5))
        elif behavior < 0.9:
            # Slow read — small scroll, long pause
            scroll_amount = random.randint(80, 200)
            page.mouse.wheel(0, scroll_amount)
            total_scrolled += scroll_amount
            time.sleep(random.uniform(1.5, 3.5))
        else:
            # Scroll back up — re-reading something
            page.mouse.wheel(0, -random.randint(150, 500))
            time.sleep(random.uniform(0.8, 2.0))

        # Occasionally move the mouse as if hovering over content or links
        if random.random() < 0.35:
            page.mouse.move(
                random.randint(150, 1000),
                random.randint(200, 800),
            )
            time.sleep(random.uniform(0.15, 0.5))

    # Final scroll back up a bit — humans often scroll back
    page.mouse.wheel(0, -random.randint(200, 600))
    time.sleep(random.uniform(0.5, 1.0))


def browse_and_capture(url: str) -> tuple[str, list[dict]]:
    """Browse a URL with human-like behavior, capturing page HTML and network responses.

    Returns (page_html, captured_network_responses).
    """
    from playwright.sync_api import sync_playwright

    captured: list[dict] = []

    def on_response(response):
        try:
            content_type = response.headers.get("content-type", "")
            if "application/json" not in content_type:
                return
            body = response.text()
            if len(body) < 500:
                return
            captured.append({
                "url": response.url,
                "content_type": content_type,
                "body_preview": body[:4000],
            })
        except Exception:
            pass

    page_html = ""
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--disable-blink-features=AutomationControlled",
                    "--no-sandbox",
                ],
            )
            context = browser.new_context(
                user_agent=random.choice(_USER_AGENTS),
                viewport={"width": 1920, "height": 1080},
                locale="en-US",
                timezone_id="Asia/Singapore",
            )

            # Mask automation signals
            context.add_init_script("""
                Object.defineProperty(navigator, 'webdriver', {get: () => false});
                Object.defineProperty(navigator, 'languages', {get: () => ['en-US', 'en']});
                Object.defineProperty(navigator, 'plugins', {get: () => [1, 2, 3, 4, 5]});
            """)

            page = context.new_page()
            page.on("response", on_response)

            page.goto(url, wait_until="domcontentloaded", timeout=30000)

            _human_browse(page)

            # Wait for network to settle after scrolling triggered lazy loads
            try:
                page.wait_for_load_state("networkidle", timeout=8000)
            except Exception:
                pass

            page_html = page.content()
            context.close()
            browser.close()
    except Exception as exc:
        logger.warning("browse_and_capture failed for %s: %s", url, exc)

    return page_html, captured


def capture_network_responses(url: str) -> list[dict]:
    """Use Playwright to intercept XHR/fetch JSON responses from a URL."""
    _html, captured = browse_and_capture(url)
    return captured


def format_structure_context(structure: dict) -> str:
    """Convert a cached domain structure into a readable context block for agent prompts."""
    if not structure:
        return ""

    lines = [
        "[DOMAIN STRUCTURE GUIDE]",
        f"Domain: {structure.get('domain', 'unknown')}",
        f"Page type: {structure.get('page_type', 'unknown')}",
        f"Confidence: {structure.get('confidence', 0)}",
        "",
        "CSS Selectors:",
    ]

    selectors = structure.get("selectors", {})
    for key, selector in selectors.items():
        lines.append(f"  {key}: {selector}")

    lines.append(f"\nCitation pattern: {structure.get('citation_pattern', 'unknown')}")

    api_endpoints = structure.get("api_endpoints", [])
    if api_endpoints:
        lines.append("\nAPI Endpoints (can fetch article data directly):")
        for ep in api_endpoints:
            lines.append(f"  {ep.get('pattern', '?')} — {ep.get('notes', '')}")

    notes = structure.get("notes", "")
    if notes:
        lines.append(f"\nNotes: {notes}")

    lines.append("[/DOMAIN STRUCTURE GUIDE]")
    return "\n".join(lines)
