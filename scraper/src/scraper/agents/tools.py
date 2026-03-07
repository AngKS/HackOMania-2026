"""Custom CrewAI tools for article extraction agents."""

from __future__ import annotations

import json
from typing import Type

from crewai.tools import BaseTool
from pydantic import BaseModel, Field


# ── Input schemas ────────────────────────────────────────────────────────────

class URLInput(BaseModel):
    url: str = Field(description="The URL to fetch and parse")


class DomainInput(BaseModel):
    url: str = Field(description="A URL from the domain to look up")


# ── NewspaperArticleTool ─────────────────────────────────────────────────────

class NewspaperArticleTool(BaseTool):
    name: str = "newspaper_article_parser"
    description: str = (
        "Parse a news article URL and return clean structured data including "
        "title, text, authors, publish_date, top_image, keywords, and summary. "
        "Best for standard news article pages."
    )
    args_schema: Type[BaseModel] = URLInput

    def _run(self, url: str) -> str:
        import nltk
        from newspaper import Article

        # Ensure required NLTK data is available
        for resource in ("punkt_tab", "punkt"):
            try:
                nltk.data.find(f"tokenizers/{resource}")
            except LookupError:
                nltk.download(resource, quiet=True)

        try:
            article = Article(url)
            article.download()
            article.parse()
            article.nlp()

            result = {
                "title": article.title or "",
                "text": article.text or "",
                "authors": article.authors or [],
                "publish_date": str(article.publish_date) if article.publish_date else None,
                "top_image": article.top_image or "",
                "keywords": article.keywords or [],
                "summary": article.summary or "",
            }
            return json.dumps(result, ensure_ascii=False)
        except Exception as exc:
            return json.dumps({"error": str(exc)})


# ── PlaywrightScrapeTool ────────────────────────────────────────────────────

class PlaywrightScrapeTool(BaseTool):
    name: str = "playwright_scraper"
    description: str = (
        "Browse a page using a headless browser with human-like mouse behavior "
        "(scrolling, pausing, mouse movements). Captures both the full page text "
        "and any JSON API responses from the network tab. Use this for "
        "JavaScript-heavy pages or when you need to discover API endpoints that "
        "serve article content. Returns page text, external links, and any "
        "captured network API responses."
    )
    args_schema: Type[BaseModel] = URLInput

    def _run(self, url: str) -> str:
        from bs4 import BeautifulSoup

        from scraper.agents.domain_structure import browse_and_capture
        from scraper.scraping.fetcher import _extract_from_soup

        try:
            page_html, network_responses = browse_and_capture(url)

            text = ""
            links: list[str] = []
            if page_html:
                soup = BeautifulSoup(page_html, "html.parser")
                extracted_text, extracted_links = _extract_from_soup(soup, url)
                text = extracted_text or ""
                links = extracted_links

            result: dict = {
                "text": text,
                "links": links,
            }
            if network_responses:
                result["network_responses"] = network_responses

            return json.dumps(result, ensure_ascii=False)
        except Exception as exc:
            return json.dumps({"error": str(exc)})


# ── DomainStructureTool ────────────────────────────────────────────────────

class DomainStructureTool(BaseTool):
    name: str = "domain_structure_lookup"
    description: str = (
        "Look up the cached HTML structure (CSS selectors) for a given domain. "
        "Returns selectors for headline, article body, byline, etc. if available. "
        "Use this to understand where content is located on a page."
    )
    args_schema: Type[BaseModel] = DomainInput
    cache_dir: str = "data/domain_structures"

    def _run(self, url: str) -> str:
        from scraper.agents.domain_structure import (
            DomainStructureCache,
            format_structure_context,
        )

        try:
            cache = DomainStructureCache(self.cache_dir)
            data = cache.load_cache(url)
            if data is None:
                return json.dumps({"status": "no_cache", "message": "No cached structure for this domain"})
            return format_structure_context(data)
        except Exception as exc:
            return json.dumps({"error": str(exc)})


# ── NetworkInterceptTool ───────────────────────────────────────────────────

class NetworkInterceptTool(BaseTool):
    name: str = "network_intercept"
    description: str = (
        "Browse a URL with human-like behavior (scrolling, mouse movements) "
        "while intercepting all XHR/fetch network responses that return JSON. "
        "This mimics a real user browsing the page, which triggers lazy-loaded "
        "content and API calls that serve article data. Use this to discover "
        "backend API endpoints on SPAs and modern news sites. Returns both the "
        "captured JSON API responses and the rendered page text."
    )
    args_schema: Type[BaseModel] = URLInput

    def _run(self, url: str) -> str:
        from bs4 import BeautifulSoup

        from scraper.agents.domain_structure import browse_and_capture
        from scraper.scraping.fetcher import _extract_from_soup

        try:
            page_html, network_responses = browse_and_capture(url)

            page_text = ""
            if page_html:
                soup = BeautifulSoup(page_html, "html.parser")
                extracted_text, _links = _extract_from_soup(soup, url)
                page_text = extracted_text or ""

            result: dict = {"page_text_preview": page_text[:3000] if page_text else ""}
            if network_responses:
                result["network_responses"] = network_responses
                result["status"] = f"captured {len(network_responses)} JSON API response(s)"
            else:
                result["status"] = "no JSON API responses captured"

            return json.dumps(result, ensure_ascii=False)
        except Exception as exc:
            return json.dumps({"error": str(exc)})
