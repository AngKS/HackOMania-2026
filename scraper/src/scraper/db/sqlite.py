"""SQLite database layer for the TruthStake scraper pipeline."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def init_db(db_path: str) -> sqlite3.Connection:
    """Create all tables if they don't exist and return a connection."""
    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")

    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS sources (
            source_id   TEXT PRIMARY KEY,
            name        TEXT NOT NULL,
            domain      TEXT NOT NULL UNIQUE,
            logo_url    TEXT,
            is_credible INTEGER NOT NULL,
            community_credibility_pct REAL,
            total_rounds            INTEGER NOT NULL DEFAULT 0,
            correctly_voted_rounds  INTEGER NOT NULL DEFAULT 0,
            created_at  TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS articles (
            article_id      TEXT PRIMARY KEY,
            headline        TEXT NOT NULL,
            article_text    TEXT NOT NULL,
            article_url     TEXT,
            source_id       TEXT NOT NULL REFERENCES sources(source_id),
            is_synthetic    INTEGER NOT NULL DEFAULT 0,
            published_date  TEXT,
            created_at      TEXT NOT NULL,
            updated_at      TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS article_back_sources (
            article_id  TEXT NOT NULL,
            source_id   TEXT NOT NULL,
            citation    TEXT,
            PRIMARY KEY (article_id, source_id),
            FOREIGN KEY (article_id) REFERENCES articles(article_id),
            FOREIGN KEY (source_id)  REFERENCES sources(source_id)
        );

        CREATE TABLE IF NOT EXISTS scrape_runs (
            run_id              TEXT PRIMARY KEY,
            seed_url            TEXT NOT NULL,
            started_at          TEXT NOT NULL,
            finished_at         TEXT,
            articles_scraped    INTEGER DEFAULT 0,
            max_depth           INTEGER NOT NULL,
            status              TEXT NOT NULL DEFAULT 'running'
        );

        CREATE TABLE IF NOT EXISTS scrape_log (
            log_id              TEXT PRIMARY KEY,
            run_id              TEXT NOT NULL REFERENCES scrape_runs(run_id),
            url                 TEXT NOT NULL,
            depth               INTEGER NOT NULL,
            llm_route           TEXT,
            detected_language   TEXT,
            status              TEXT NOT NULL,
            error_message       TEXT,
            scraped_at          TEXT NOT NULL
        );
        """
    )
    conn.commit()
    return conn


# ---------------------------------------------------------------------------
# Helper functions
# ---------------------------------------------------------------------------


def get_source_id_by_domain(conn: sqlite3.Connection, domain: str) -> str | None:
    """Return source_id for a domain, or None if not found."""
    row = conn.execute(
        "SELECT source_id FROM sources WHERE domain = ?", (domain,)
    ).fetchone()
    return row[0] if row else None


def insert_source(
    conn: sqlite3.Connection,
    source_id: str,
    name: str,
    domain: str,
    is_credible: bool,
    logo_url: str | None = None,
) -> None:
    """Insert a source if the domain doesn't already exist."""
    now = _now_iso()
    conn.execute(
        """
        INSERT OR IGNORE INTO sources
            (source_id, name, domain, logo_url, is_credible, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """,
        (source_id, name, domain, logo_url, int(is_credible), now),
    )
    conn.commit()


def insert_article(
    conn: sqlite3.Connection,
    article_id: str,
    headline: str,
    article_text: str,
    article_url: str,
    source_id: str,
    is_synthetic: bool = False,
    published_date: str | None = None,
) -> None:
    """Insert a new article."""
    now = _now_iso()
    conn.execute(
        """
        INSERT INTO articles
            (article_id, headline, article_text, article_url, source_id,
             is_synthetic, published_date, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            article_id,
            headline,
            article_text,
            article_url,
            source_id,
            int(is_synthetic),
            published_date,
            now,
            now,
        ),
    )
    conn.commit()


def insert_article_back_source(
    conn: sqlite3.Connection,
    article_id: str,
    source_id: str,
    citation: str | None = None,
) -> None:
    """Insert a back-source reference for an article."""
    conn.execute(
        """
        INSERT INTO article_back_sources (article_id, source_id, citation)
        VALUES (?, ?, ?)
        """,
        (article_id, source_id, citation),
    )
    conn.commit()


def create_scrape_run(
    conn: sqlite3.Connection,
    run_id: str,
    seed_url: str,
    max_depth: int,
) -> str:
    """Create a new scrape run and return its run_id."""
    now = _now_iso()
    conn.execute(
        """
        INSERT INTO scrape_runs (run_id, seed_url, started_at, max_depth, status)
        VALUES (?, ?, ?, ?, 'running')
        """,
        (run_id, seed_url, now, max_depth),
    )
    conn.commit()
    return run_id


def update_scrape_run(
    conn: sqlite3.Connection,
    run_id: str,
    status: str,
    articles_scraped: int | None = None,
) -> None:
    """Update a scrape run's status and optionally the article count."""
    finished_at = _now_iso() if status in ("completed", "failed") else None
    if articles_scraped is not None:
        conn.execute(
            """
            UPDATE scrape_runs
            SET status = ?, articles_scraped = ?, finished_at = ?
            WHERE run_id = ?
            """,
            (status, articles_scraped, finished_at, run_id),
        )
    else:
        conn.execute(
            """
            UPDATE scrape_runs
            SET status = ?, finished_at = ?
            WHERE run_id = ?
            """,
            (status, finished_at, run_id),
        )
    conn.commit()


def insert_scrape_log(
    conn: sqlite3.Connection,
    log_id: str,
    run_id: str,
    url: str,
    depth: int,
    status: str,
    llm_route: str | None = None,
    detected_language: str | None = None,
    error_message: str | None = None,
) -> None:
    """Insert a scrape log entry."""
    now = _now_iso()
    conn.execute(
        """
        INSERT INTO scrape_log
            (log_id, run_id, url, depth, llm_route, detected_language,
             status, error_message, scraped_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (log_id, run_id, url, depth, llm_route, detected_language, status, error_message, now),
    )
    conn.commit()
