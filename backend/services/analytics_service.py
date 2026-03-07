from __future__ import annotations

from clickhouse_connect.driver import Client


def get_source_analytics(client: Client, source_url: str) -> dict:
    """Compute confusion-matrix metrics and credibility score for a source.

    Executes a single optimised ClickHouse query that CROSS JOINs two
    aggregate subqueries:

    1. **Confusion matrix** (from ``votes``):
       Uses ``countIf()`` to bucket every vote into TP / FN / TN / FP
       by comparing ``sources.is_credible`` (ground truth) against
       ``votes.vote_choice`` (user prediction).

    2. **Source credibility** (from ``articles``):
       Counts how many articles from this source are actually credible,
       regardless of any votes cast.  Produces the
       ``source_credibility_score`` percentage.

    All three tables involved (``votes``, ``articles``, ``sources``) are
    ``ReplacingMergeTree`` engines, so ``FINAL`` is applied to each for
    correct deduplication.

    Division-by-zero is handled in Python after the query returns: if
    ``total_votes`` or ``total_articles`` is 0 the corresponding
    percentages default to ``0.0``.
    """
    result = client.query(
        """
        SELECT
            cm.tp, cm.fn, cm.tn, cm.fp, cm.total_votes,
            ac.total_articles, ac.credible_articles
        FROM (
            SELECT
                countIf(s.is_credible = 1 AND v.vote_choice = 'credible')     AS tp,
                countIf(s.is_credible = 1 AND v.vote_choice = 'not_credible') AS fn,
                countIf(s.is_credible = 0 AND v.vote_choice = 'not_credible') AS tn,
                countIf(s.is_credible = 0 AND v.vote_choice = 'credible')     AS fp,
                count() AS total_votes
            FROM votes FINAL AS v
            INNER JOIN articles FINAL AS a ON v.article_id = a.article_id
            INNER JOIN sources  FINAL AS s ON a.source_id  = s.source_id
            WHERE s.domain = {source_url:String}
        ) AS cm
        CROSS JOIN (
            SELECT
                count()                    AS total_articles,
                countIf(s.is_credible = 1) AS credible_articles
            FROM articles FINAL AS a
            INNER JOIN sources FINAL AS s ON a.source_id = s.source_id
            WHERE s.domain = {source_url:String}
        ) AS ac
        """,
        parameters={"source_url": source_url},
    )

    row = result.result_rows[0]
    tp = int(row[0])
    fn = int(row[1])
    tn = int(row[2])
    fp = int(row[3])
    total_votes = int(row[4])
    total_articles = int(row[5])
    credible_articles = int(row[6])

    def _pct(numerator: int, denominator: int) -> float:
        return round(numerator / denominator * 100, 1) if denominator > 0 else 0.0

    return {
        "source_url": source_url,
        "total_votes": total_votes,
        "total_articles": total_articles,
        "credible_articles": credible_articles,
        "tp": tp,
        "fn": fn,
        "tn": tn,
        "fp": fp,
        "tp_percentage": _pct(tp, total_votes),
        "fn_percentage": _pct(fn, total_votes),
        "tn_percentage": _pct(tn, total_votes),
        "fp_percentage": _pct(fp, total_votes),
        "public_win_rate": _pct(tp + tn, total_votes),
        "source_credibility_score": _pct(credible_articles, total_articles),
    }
