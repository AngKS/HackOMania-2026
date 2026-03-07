"""Streamlit dashboard for the TruthStake scraper pipeline."""

from __future__ import annotations

import sqlite3
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import pandas as pd
import streamlit as st
from pyvis.network import Network

from scraper.config import ScraperSettings
from scraper.db.neo4j import GraphDBController
from scraper.db.sqlite import init_db

# ---------------------------------------------------------------------------
# Page config
# ---------------------------------------------------------------------------
st.set_page_config(page_title="TruthStake Scraper", layout="wide")

# ---------------------------------------------------------------------------
# Settings (loaded once)
# ---------------------------------------------------------------------------
if "settings" not in st.session_state:
    st.session_state.settings = ScraperSettings()

settings: ScraperSettings = st.session_state.settings


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _get_sqlite_conn() -> sqlite3.Connection:
    db_path = settings.sqlite_db_path
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    return init_db(db_path)


def _query_df(table: str) -> pd.DataFrame:
    conn = _get_sqlite_conn()
    try:
        return pd.read_sql_query(f"SELECT * FROM {table}", conn)  # noqa: S608
    except Exception:
        return pd.DataFrame()
    finally:
        conn.close()


def _poll_scraper() -> None:
    """Check if the subprocess is still alive and update status."""
    proc: subprocess.Popen | None = st.session_state.get("scraper_proc")
    if proc is None:
        return
    ret = proc.poll()
    if ret is None:
        return
    if ret == 0:
        st.session_state.scraper_status = "completed"
    else:
        stderr = proc.stderr.read() if proc.stderr else ""
        st.session_state.scraper_status = f"failed (exit {ret}): {stderr[-300:]}"
    st.session_state.scraper_proc = None


# ---------------------------------------------------------------------------
# Sidebar
# ---------------------------------------------------------------------------
with st.sidebar:
    st.title("TruthStake Scraper")
    st.caption("Agentic news scraping pipeline")
    st.divider()

    st.subheader("Connections")
    st.text_input("SQLite DB Path", value=settings.sqlite_db_path, disabled=True)

    if "neo4j_ok" not in st.session_state:
        st.session_state.neo4j_ok = False
        if settings.neo4j_uri:
            try:
                _graph = GraphDBController(
                    settings.neo4j_uri, settings.neo4j_username, settings.neo4j_password
                )
                _graph.driver.verify_connectivity()
                _graph.close()
                st.session_state.neo4j_ok = True
            except Exception as exc:
                st.session_state.neo4j_err = str(exc)

    neo4j_ok = st.session_state.neo4j_ok
    if settings.neo4j_uri:
        st.text_input("Neo4j URI", value=settings.neo4j_uri, disabled=True)
        if neo4j_ok:
            st.success("Neo4j connected")
        else:
            st.error(f"Neo4j: {st.session_state.get('neo4j_err', 'not configured')}")
    else:
        st.warning("Neo4j URI not configured")

# ---------------------------------------------------------------------------
# Poll running scraper on every rerun
# ---------------------------------------------------------------------------
_poll_scraper()

# ---------------------------------------------------------------------------
# Tab layout
# ---------------------------------------------------------------------------
tab_scrape, tab_graph, tab_data = st.tabs(
    ["Scraper", "Citation Graph", "SQLite Data"]
)

# ========================== TAB 1: SCRAPER ==================================
with tab_scrape:
    st.header("Start a Scraping Run")

    col_left, col_right = st.columns([2, 1])

    with col_left:
        urls_text = st.text_area(
            "Source URLs (one per line)",
            height=180,
            placeholder="https://example-news-site.com/article-1\nhttps://another-site.com/story-2",
        )
        topic = st.text_input(
            "Topic of interest",
            placeholder="e.g. Singapore elections, climate policy, tech layoffs",
        )

    with col_right:
        max_depth = st.slider("Max BFS depth", min_value=1, max_value=5, value=3)
        st.markdown("---")

        status = st.session_state.get("scraper_status", "idle")
        if status == "running":
            st.info("Scraper is running... check the terminal for live progress.")
        elif status == "completed":
            st.success("Scraping completed!")
        elif status != "idle" and status.startswith("failed"):
            st.error(status)

        is_running = status == "running"
        start_disabled = is_running or not urls_text.strip()

        if st.button("Start Scraping", type="primary", disabled=start_disabled):
            urls = [u.strip() for u in urls_text.strip().splitlines() if u.strip()]
            if not urls:
                st.warning("Enter at least one URL.")
            else:
                cmds = [
                    f"{sys.executable} -m scraper {url!r} --max-depth {max_depth}"
                    for url in urls
                ]
                full_cmd = " && ".join(cmds)
                scraper_dir = str(Path(__file__).resolve().parents[2])
                proc = subprocess.Popen(
                    full_cmd,
                    shell=True,
                    cwd=scraper_dir,
                    stderr=subprocess.PIPE,
                    text=True,
                )
                st.session_state.scraper_proc = proc
                st.session_state.scraper_status = "running"
                st.session_state.scraper_started = time.time()
                st.rerun()

    # Auto-refresh while running — use st.empty + fragment to avoid full page rerender
    if status == "running":
        elapsed = time.time() - st.session_state.get("scraper_started", time.time())
        st.caption(f"Elapsed: {elapsed:.0f}s")

        log_df = _query_df("scrape_log")
        if not log_df.empty:
            st.subheader("Live Scrape Log")
            st.dataframe(
                log_df.sort_values("scraped_at", ascending=False).head(20),
                hide_index=True,
            )

        time.sleep(5)
        st.rerun()

    if topic:
        st.caption(f"Topic filter: **{topic}** (will be used for agent context)")

# ========================== TAB 2: CITATION GRAPH ===========================
with tab_graph:
    st.header("Citation Graph")

    if not neo4j_ok:
        st.warning("Neo4j is not connected. Configure credentials in .env to view the graph.")
    else:
        if st.button("Refresh Graph", key="refresh_graph"):
            st.session_state.pop("graph_html", None)

        try:
            graph = GraphDBController(
                settings.neo4j_uri, settings.neo4j_username, settings.neo4j_password
            )
            nodes, edges = graph.get_all_nodes_and_edges()
            graph.close()

            if not nodes:
                st.info("No articles in the graph yet. Run the scraper first.")
            else:
                col_m1, col_m2 = st.columns(2)
                col_m1.metric("Articles", len(nodes))
                col_m2.metric("Citations", len(edges))

                net = Network(
                    height="600px",
                    width="100%",
                    directed=True,
                    bgcolor="#0e1117",
                    font_color="white",
                )
                net.barnes_hut(gravity=-3000, spring_length=150)

                url_to_label: dict[str, str] = {}
                for n in nodes:
                    label = n.get("headline") or urlparse(n["url"]).netloc
                    url_to_label[n["url"]] = label
                    net.add_node(
                        n["url"],
                        label=label[:40],
                        title=n["url"],
                        color="#4fc3f7",
                    )

                for e in edges:
                    if e["source"] not in url_to_label:
                        net.add_node(
                            e["source"],
                            label=urlparse(e["source"]).netloc,
                            title=e["source"],
                            color="#90a4ae",
                        )
                    if e["target"] not in url_to_label:
                        net.add_node(
                            e["target"],
                            label=urlparse(e["target"]).netloc,
                            title=e["target"],
                            color="#90a4ae",
                        )
                    net.add_edge(e["source"], e["target"], color="#ffffff55")

                html_path = Path("data/graph.html")
                html_path.parent.mkdir(parents=True, exist_ok=True)
                net.save_graph(str(html_path))
                st.components.v1.html(html_path.read_text(), height=620, scrolling=True)

        except Exception as exc:
            st.error(f"Failed to load graph: {exc}")


# ========================== TAB 3: SQLITE DATA ==============================
with tab_data:
    st.header("SQLite Database")

    if st.button("Refresh Data", key="refresh_data"):
        pass

    data_tab1, data_tab2, data_tab3, data_tab4, data_tab5 = st.tabs(
        ["Articles", "Sources", "Back Sources", "Scrape Runs", "Scrape Log"]
    )

    with data_tab1:
        df = _query_df("articles")
        st.caption(f"{len(df)} rows")
        if not df.empty:
            st.dataframe(df, hide_index=True)
        else:
            st.info("No articles yet.")

    with data_tab2:
        df = _query_df("sources")
        st.caption(f"{len(df)} rows")
        if not df.empty:
            st.dataframe(df, hide_index=True)
        else:
            st.info("No sources yet.")

    with data_tab3:
        df = _query_df("article_back_sources")
        st.caption(f"{len(df)} rows")
        if not df.empty:
            st.dataframe(df, hide_index=True)
        else:
            st.info("No back sources yet.")

    with data_tab4:
        df = _query_df("scrape_runs")
        st.caption(f"{len(df)} rows")
        if not df.empty:
            st.dataframe(df, hide_index=True)
        else:
            st.info("No scrape runs yet.")

    with data_tab5:
        df = _query_df("scrape_log")
        st.caption(f"{len(df)} rows")
        if not df.empty:
            st.dataframe(df, hide_index=True)
        else:
            st.info("No scrape logs yet.")
