import os

import clickhouse_connect
from dotenv import load_dotenv

load_dotenv()


def get_clickhouse_client():
    client = clickhouse_connect.get_client(
        host=os.getenv("CLICKHOUSE_HOST", "localhost"),
        port=int(os.getenv("CLICKHOUSE_PORT", "443")),
        username=os.getenv("CLICKHOUSE_USER", "default"),
        password=os.getenv("CLICKHOUSE_PASSWORD", ""),
        secure=os.getenv("CLICKHOUSE_SECURE", "true").lower() == "true",
    )
    return client


def setup_clickhouse_tables(client):
    # Analytics: tracks article lineage chains for credibility graph
    client.command("""
        CREATE TABLE IF NOT EXISTS article_chains (
            article_id UUID,
            chain_id UUID,
            source_name String,
            headline String,
            position UInt8,
            is_credible UInt8,
            created_at DateTime
        ) ENGINE = MergeTree()
        ORDER BY (created_at, article_id)
    """)

    # Analytics: immutable log of every vote cast, for trend analysis
    client.command("""
        CREATE TABLE IF NOT EXISTS vote_logs (
            vote_id UUID,
            round_id UUID,
            article_id UUID,
            user_id UUID,
            vote_choice String,
            credits_staked UInt32,
            voted_at DateTime
        ) ENGINE = MergeTree()
        ORDER BY (voted_at, round_id)
    """)

    # Analytics: round-level settlement snapshots
    client.command("""
        CREATE TABLE IF NOT EXISTS round_settlements (
            round_id UUID,
            article_id UUID,
            result String,
            total_credits_staked UInt32,
            credible_credits UInt32,
            not_credible_credits UInt32,
            settled_at DateTime
        ) ENGINE = MergeTree()
        ORDER BY (settled_at, round_id)
    """)
