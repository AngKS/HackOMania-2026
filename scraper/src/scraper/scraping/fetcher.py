"""Page fetching with requests (fast) and Playwright fallback (JS-rendered)."""

from __future__ import annotations

import random
import time
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup

# Responses that suggest we need a real browser
_BLOCKED_INDICATORS = [
    "enable javascript",
    "please enable js",
    "checking your browser",
    "just a moment",
    "access denied",
    "captcha",
    "cf-browser-verification",
    "ray id",
]

_USER_AGENTS = [
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15",
]


def _extract_from_soup(soup: BeautifulSoup, url: str) -> tuple[str | None, list[str]]:
    """Clean HTML and extract article text + external links from a BeautifulSoup object.

    Focuses on main article content, filtering out navigation, menus, sidebars,
    footers, and other non-content elements.
    """
    # Remove non-content elements
    for tag in soup(
        ["script", "style", "nav", "footer", "aside", "noscript", "header",
         "iframe", "svg", "form", "button"]
    ):
        tag.extract()

    # Remove elements by common nav/menu/sidebar roles and classes
    for attr in ("role", "class", "id"):
        for el in soup.find_all(attrs={attr: True}):
            val = el.get(attr, "")
            if isinstance(val, list):
                val = " ".join(val)
            val_lower = val.lower()
            if any(
                kw in val_lower
                for kw in (
                    "nav", "menu", "sidebar", "breadcrumb", "toolbar",
                    "footer", "header", "widget", "banner", "cookie",
                    "social", "share", "related", "recommended",
                    "newsletter", "subscribe", "popup", "modal",
                    "advertisement", "ad-", "ad_",
                )
            ):
                el.extract()

    # Try to find the main article content container first
    article_text = None
    for selector in (
        "article",
        "[role='main']",
        "main",
        ".article-content",
        ".article-body",
        ".story-body",
        ".post-content",
        ".entry-content",
        "#article-body",
        ".content-body",
    ):
        container = soup.select_one(selector)
        if container:
            text = container.get_text(separator="\n", strip=True)
            if text and len(text) >= 100:
                article_text = text
                break

    # Fall back to full body text if no article container found
    if not article_text:
        article_text = soup.get_text(separator="\n", strip=True)

    if not article_text or len(article_text) < 50:
        return None, []

    raw_links: list[str] = []
    base_domain = urlparse(url).netloc
    for link in soup.find_all("a", href=True):
        full_url = urljoin(url, link["href"])
        if urlparse(full_url).netloc != base_domain:
            raw_links.append(full_url)

    return article_text, list(set(raw_links))


def _looks_blocked(html: str) -> bool:
    """Check if the HTML response looks like a bot-block page."""
    lower = html.lower()
    return any(indicator in lower for indicator in _BLOCKED_INDICATORS)


def _fetch_with_requests(url: str) -> tuple[str | None, list[str], bool, str]:
    """Try fetching with requests. Returns (text, links, needs_browser, raw_html)."""
    headers = {"User-Agent": random.choice(_USER_AGENTS)}
    try:
        resp = requests.get(url, headers=headers, timeout=15)
        resp.raise_for_status()
    except requests.RequestException:
        return None, [], True, ""  # Network error → try browser

    if _looks_blocked(resp.text):
        return None, [], True, ""  # Blocked → try browser

    raw_html = resp.text
    soup = BeautifulSoup(raw_html, "html.parser")
    text, links = _extract_from_soup(soup, url)

    if text is None:
        return None, [], True, ""  # Empty content → try browser

    return text, links, False, raw_html


def _fetch_with_playwright(url: str) -> tuple[str | None, list[str], str]:
    """Fallback: fetch with headless Chromium + human-like behavior."""
    from playwright.sync_api import sync_playwright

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

        try:
            page.goto(url, wait_until="domcontentloaded", timeout=30000)

            # Human-like: wait for page to render
            time.sleep(random.uniform(2.0, 4.0))

            # Scroll down slowly to trigger lazy-loaded content
            for _ in range(3):
                page.mouse.wheel(0, random.randint(300, 600))
                time.sleep(random.uniform(0.4, 1.0))

            # Try to wait for network to settle, but don't fail on timeout
            try:
                page.wait_for_load_state("networkidle", timeout=8000)
            except Exception:
                pass  # Proceed with what we have

            html = page.content()
        except Exception:
            return None, [], ""
        finally:
            context.close()
            browser.close()

    soup = BeautifulSoup(html, "html.parser")
    text, links = _extract_from_soup(soup, url)
    return text, links, html


def scrape_page_full(url: str) -> tuple[str | None, list[str], str]:
    """Fetch a page and return (text, links, raw_html).

    Tries requests first, falls back to Playwright if blocked.
    """
    text, links, needs_browser, raw_html = _fetch_with_requests(url)

    if not needs_browser and text:
        return text, links, raw_html

    # Playwright fallback
    print(f"  [playwright] Falling back to headless browser for {url}")
    return _fetch_with_playwright(url)


def scrape_and_clean_page(url: str) -> tuple[str | None, list[str]]:
    """Fetch a page: try requests first, fall back to Playwright if blocked."""
    text, links, _raw_html = scrape_page_full(url)
    return text, links
