from __future__ import annotations

from neo4j import GraphDatabase


class GraphDBController:
    def __init__(self, uri: str, user: str, password: str, database: str = "", timeout: float = 10) -> None:
        self.driver = GraphDatabase.driver(
            uri,
            auth=(user, password),
            connection_timeout=timeout,
            max_connection_lifetime=300,
        )
        self._database = database or None

    def initialize_schema(self) -> None:
        with self.driver.session(database=self._database) as session:
            session.run(
                "CREATE CONSTRAINT IF NOT EXISTS "
                "FOR (a:Article) REQUIRE a.url IS UNIQUE"
            )

    def add_article_and_citations(
        self,
        source_url: str,
        headline: str,
        content: str,
        language: str,
        cited_urls: list[str],
        external_links: list[str] | None = None,
    ) -> None:
        with self.driver.session(database=self._database) as session:
            session.run(
                "MERGE (a:Article {url: $source_url}) "
                "SET a.headline = $headline, a.content = $content, a.language = $language",
                source_url=source_url,
                headline=headline,
                content=content,
                language=language,
            )
            if cited_urls:
                # cited_urls must be a flat list of strings (sanitized by caller)
                session.run(
                    "MATCH (a:Article {url: $source_url}) "
                    "UNWIND $cited_urls AS cited_url "
                    "MERGE (c:Article {url: cited_url}) "
                    "MERGE (a)-[:CITES]->(c)",
                    source_url=source_url,
                    cited_urls=cited_urls,
                )
            if external_links:
                session.run(
                    "MATCH (a:Article {url: $source_url}) "
                    "UNWIND $external_links AS link_url "
                    "MERGE (e:ExternalLink {url: link_url}) "
                    "MERGE (a)-[:LINKS_TO]->(e)",
                    source_url=source_url,
                    external_links=external_links,
                )

    def get_all_nodes_and_edges(self) -> tuple[list[dict], list[dict]]:
        """Return all Article nodes and CITES edges for visualization."""
        with self.driver.session(database=self._database) as session:
            nodes_result = session.run(
                "MATCH (a:Article) "
                "RETURN a.url AS url, a.headline AS headline, a.language AS language"
            )
            nodes = [dict(record) for record in nodes_result]

            edges_result = session.run(
                "MATCH (a:Article)-[:CITES]->(b:Article) "
                "RETURN a.url AS source, b.url AS target"
            )
            edges = [dict(record) for record in edges_result]

        return nodes, edges

    def close(self) -> None:
        self.driver.close()
