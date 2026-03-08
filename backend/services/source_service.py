from __future__ import annotations

import uuid
from uuid import UUID

from clickhouse_connect.driver import Client


def get_all_sources(client: Client) -> list[dict]:
    """Fetch all deduplicated sources from ClickHouse."""
    result = client.query("SELECT * FROM sources FINAL ORDER BY name")
    columns = result.column_names
    rows: list[dict] = []
    for row in result.result_rows:
        d = dict(zip(columns, row))
        for k, v in d.items():
            if isinstance(v, uuid.UUID):
                d[k] = str(v)
            elif hasattr(v, "isoformat"):
                d[k] = v.isoformat()
        rows.append(d)
    return rows


def get_article_backsources(client: Client, article_id: UUID) -> dict:
    """Return all cited back-sources for an article, enriched with full source metadata.

    Joins ``article_back_sources`` (junction table) with ``sources`` (ground-truth
    registry).  When the article exists but has no back-source rows an empty
    ``backsources`` list is returned — never a 500.

    Query strategy
    --------------
    ``article_back_sources`` uses a plain ``MergeTree`` (no ``ReplacingMergeTree``),
    so ``FINAL`` is not needed there.  ``sources`` is a ``ReplacingMergeTree``, so we
    read it with ``FINAL`` to get the deduplicated, most-recent version of each row.
    The JOIN is done inside ClickHouse to minimise round-trips.
    """
    result = client.query(
        """
        SELECT
            abs.source_id,
            s.name,
            s.domain,
            s.logo_url,
            s.is_credible,
            s.community_credibility_pct,
            s.total_rounds,
            s.correctly_voted_rounds,
            abs.citation
        FROM article_back_sources AS abs
        INNER JOIN sources FINAL AS s
            ON abs.source_id = s.source_id
        WHERE abs.article_id = {article_id:UUID}
        ORDER BY s.name ASC
        """,
        parameters={"article_id": str(article_id)},
    )

    backsources = []
    for row in result.result_rows:
        (
            source_id,
            name,
            domain,
            logo_url,
            is_credible_raw,
            community_credibility_pct,
            total_rounds,
            correctly_voted_rounds,
            citation,
        ) = row

        backsources.append(
            {
                "source_id": str(source_id)
                if isinstance(source_id, uuid.UUID)
                else source_id,
                "name": name,
                "domain": domain,
                "logo_url": logo_url,
                "is_credible": bool(is_credible_raw),
                "community_credibility_pct": (
                    float(community_credibility_pct)
                    if community_credibility_pct is not None
                    else None
                ),
                "total_rounds": int(total_rounds),
                "correctly_voted_rounds": int(correctly_voted_rounds),
                "citation": citation,
            }
        )

    return {
        "article_id": str(article_id),
        "backsources": backsources,
    }
