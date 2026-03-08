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
    _create_transactional_tables(client)
    _create_analytics_tables(client)
    _create_materialized_views(client)


# ── Transactional tables ──────────────────────────────────────────────


def _create_transactional_tables(client):
    client.command("""
        CREATE TABLE IF NOT EXISTS sources (
            source_id UUID CODEC(ZSTD(1)),
            name String CODEC(LZ4HC),
            domain String CODEC(LZ4HC),
            logo_url Nullable(String) CODEC(LZ4HC),
            is_credible UInt8 CODEC(T64, ZSTD(1)),
            community_credibility_pct Nullable(Float64) CODEC(Gorilla, ZSTD(1)),
            total_rounds UInt32 DEFAULT 0 CODEC(T64, ZSTD(1)),
            correctly_voted_rounds UInt32 DEFAULT 0 CODEC(T64, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        ORDER BY source_id
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS articles (
            article_id UUID CODEC(ZSTD(1)),
            headline String CODEC(LZ4HC),
            article_text String CODEC(ZSTD(3)),
            article_url Nullable(String) CODEC(LZ4HC),
            source_id UUID CODEC(ZSTD(1)),
            source String DEFAULT '' CODEC(LZ4HC),
            tags Array(String) DEFAULT [] CODEC(ZSTD(1)),
            is_synthetic UInt8 CODEC(T64, ZSTD(1)),
            published_date Nullable(DateTime64(3)) CODEC(Delta, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        PARTITION BY toYYYYMM(created_at)
        ORDER BY article_id
    """)
    # Migrate existing tables that may lack new columns
    client.command("ALTER TABLE articles ADD COLUMN IF NOT EXISTS source String DEFAULT '' CODEC(LZ4HC) AFTER source_id")
    client.command("ALTER TABLE articles ADD COLUMN IF NOT EXISTS tags Array(String) DEFAULT [] CODEC(ZSTD(1)) AFTER source")

    client.command("""
        CREATE TABLE IF NOT EXISTS article_back_sources (
            article_id UUID CODEC(ZSTD(1)),
            source_id UUID CODEC(ZSTD(1)),
            citation Nullable(String) CODEC(LZ4HC)
        ) ENGINE = MergeTree()
        ORDER BY (article_id, source_id)
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS users (
            user_id UUID CODEC(ZSTD(1)),
            google_sub String CODEC(LZ4HC),
            username String CODEC(LZ4HC),
            email String CODEC(LZ4HC),
            picture_url Nullable(String) CODEC(LZ4HC),
            credits Int32 DEFAULT 100 CODEC(T64, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        ORDER BY user_id
    """)
    # Migrate existing tables that may lack new columns
    client.command("ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub String CODEC(LZ4HC) AFTER user_id")
    client.command("ALTER TABLE users ADD COLUMN IF NOT EXISTS picture_url Nullable(String) CODEC(LZ4HC) AFTER email")
    client.command("ALTER TABLE articles ADD COLUMN IF NOT EXISTS tags Array(String) DEFAULT [] CODEC(ZSTD(1)) AFTER is_synthetic")

    client.command("""
        CREATE TABLE IF NOT EXISTS bots (
            user_id UUID CODEC(ZSTD(1)),
            profile_key LowCardinality(String) CODEC(ZSTD(1)),
            provider LowCardinality(String) CODEC(ZSTD(1)),
            model LowCardinality(String) CODEC(ZSTD(1)),
            risk_level LowCardinality(String) CODEC(ZSTD(1)),
            stake_min UInt16 DEFAULT 1 CODEC(T64, ZSTD(1)),
            stake_max UInt16 DEFAULT 1 CODEC(T64, ZSTD(1)),
            participation_rate Float32 DEFAULT 0.0 CODEC(Gorilla, ZSTD(1)),
            comment_style LowCardinality(String) DEFAULT '' CODEC(ZSTD(1)),
            comment_susceptibility Float32 DEFAULT 0.0 CODEC(Gorilla, ZSTD(1)),
            is_active UInt8 DEFAULT 1 CODEC(T64, ZSTD(1)),
            disabled_at Nullable(DateTime64(3)) CODEC(Delta, ZSTD(1)),
            last_action_at Nullable(DateTime64(3)) CODEC(Delta, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        ORDER BY user_id
    """)
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS profile_key LowCardinality(String) CODEC(ZSTD(1)) AFTER user_id")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS provider LowCardinality(String) CODEC(ZSTD(1)) AFTER profile_key")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS model LowCardinality(String) CODEC(ZSTD(1)) AFTER provider")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS risk_level LowCardinality(String) CODEC(ZSTD(1)) AFTER model")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS stake_min UInt16 DEFAULT 1 CODEC(T64, ZSTD(1)) AFTER risk_level")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS stake_max UInt16 DEFAULT 1 CODEC(T64, ZSTD(1)) AFTER stake_min")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS participation_rate Float32 DEFAULT 0.0 CODEC(Gorilla, ZSTD(1)) AFTER stake_max")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS comment_style LowCardinality(String) DEFAULT '' CODEC(ZSTD(1)) AFTER participation_rate")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS comment_susceptibility Float32 DEFAULT 0.0 CODEC(Gorilla, ZSTD(1)) AFTER comment_style")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS is_active UInt8 DEFAULT 1 CODEC(T64, ZSTD(1)) AFTER comment_susceptibility")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS disabled_at Nullable(DateTime64(3)) CODEC(Delta, ZSTD(1)) AFTER is_active")
    client.command("ALTER TABLE bots ADD COLUMN IF NOT EXISTS last_action_at Nullable(DateTime64(3)) CODEC(Delta, ZSTD(1)) AFTER disabled_at")

    client.command("""
        CREATE TABLE IF NOT EXISTS credit_transactions (
            tx_id UUID CODEC(ZSTD(1)),
            user_id UUID CODEC(ZSTD(1)),
            amount Int32 CODEC(T64, ZSTD(1)),
            balance_after Int32 CODEC(T64, ZSTD(1)),
            reason LowCardinality(String) CODEC(ZSTD(1)),
            round_id Nullable(UUID) CODEC(ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            PROJECTION tx_by_user (
                SELECT * ORDER BY user_id, created_at
            )
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMM(created_at)
        ORDER BY (created_at, tx_id)
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS rounds (
            round_id UUID CODEC(ZSTD(1)),
            article_id UUID CODEC(ZSTD(1)),
            opens_at DateTime64(3) CODEC(Delta, ZSTD(1)),
            closes_at DateTime64(3) CODEC(Delta, ZSTD(1)),
            status LowCardinality(String) DEFAULT 'open' CODEC(ZSTD(1)),
            result LowCardinality(Nullable(String)) CODEC(ZSTD(1)),
            total_credits_staked UInt32 DEFAULT 0 CODEC(T64, ZSTD(1)),
            credible_credits UInt32 DEFAULT 0 CODEC(T64, ZSTD(1)),
            not_credible_credits UInt32 DEFAULT 0 CODEC(T64, ZSTD(1)),
            settled_at Nullable(DateTime64(3)) CODEC(Delta, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        PARTITION BY toYYYYMM(created_at)
        ORDER BY round_id
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS votes (
            vote_id UUID CODEC(ZSTD(1)),
            round_id UUID CODEC(ZSTD(1)),
            article_id UUID CODEC(ZSTD(1)),
            user_id UUID CODEC(ZSTD(1)),
            vote_choice LowCardinality(String) CODEC(ZSTD(1)),
            credits_staked UInt32 CODEC(T64, ZSTD(1)),
            payout_received Nullable(Int32) CODEC(T64, ZSTD(1)),
            is_correct Nullable(UInt8) CODEC(T64, ZSTD(1)),
            voted_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        PARTITION BY toYYYYMM(voted_at)
        ORDER BY vote_id
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS comments (
            comment_id UUID DEFAULT generateUUIDv4() CODEC(ZSTD(1)),
            article_id UUID CODEC(ZSTD(1)),
            user_id UUID CODEC(ZSTD(1)),
            parent_comment_id Nullable(UUID) CODEC(ZSTD(1)),
            content String CODEC(ZSTD(3)),
            upvotes Int32 DEFAULT 0 CODEC(T64, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            updated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = ReplacingMergeTree(updated_at)
        ORDER BY comment_id
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS comment_upvotes (
            comment_id UUID CODEC(ZSTD(1)),
            user_id UUID CODEC(ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = MergeTree()
        ORDER BY (comment_id, user_id)
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS round_education_insights (
            round_id UUID CODEC(ZSTD(1)),
            article_id UUID CODEC(ZSTD(1)),
            status LowCardinality(String) DEFAULT 'unavailable' CODEC(ZSTD(1)),
            majority_side LowCardinality(String) DEFAULT '' CODEC(ZSTD(1)),
            snippet String DEFAULT '' CODEC(ZSTD(3)),
            majority_explanation String DEFAULT '' CODEC(ZSTD(3)),
            outcome_explanation String DEFAULT '' CODEC(ZSTD(3)),
            look_out_for Array(String) DEFAULT [] CODEC(ZSTD(1)),
            signal_cards_json String DEFAULT '[]' CODEC(ZSTD(3)),
            model LowCardinality(String) DEFAULT '' CODEC(ZSTD(1)),
            prompt_version LowCardinality(String) DEFAULT '' CODEC(ZSTD(1)),
            generated_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            error_message String DEFAULT '' CODEC(ZSTD(3))
        ) ENGINE = ReplacingMergeTree(generated_at)
        ORDER BY round_id
    """)


# ── Analytics tables ──────────────────────────────────────────────────


def _create_analytics_tables(client):
    client.command("""
        CREATE TABLE IF NOT EXISTS article_chains (
            article_id UUID CODEC(ZSTD(1)),
            chain_id UUID CODEC(ZSTD(1)),
            source_name String CODEC(LZ4HC),
            headline String CODEC(LZ4HC),
            position UInt8 CODEC(T64, ZSTD(1)),
            is_credible UInt8 CODEC(T64, ZSTD(1)),
            created_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMM(created_at)
        ORDER BY (created_at, article_id)
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS vote_logs (
            vote_id UUID CODEC(ZSTD(1)),
            round_id UUID CODEC(ZSTD(1)),
            article_id UUID CODEC(ZSTD(1)),
            user_id UUID CODEC(ZSTD(1)),
            vote_choice LowCardinality(String) CODEC(ZSTD(1)),
            credits_staked UInt32 CODEC(T64, ZSTD(1)),
            voted_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1)),
            PROJECTION vote_logs_by_round (
                SELECT * ORDER BY round_id, voted_at
            )
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMM(voted_at)
        ORDER BY (voted_at, round_id)
        TTL toDateTime(voted_at) + INTERVAL 1 YEAR
    """)

    client.command("""
        CREATE TABLE IF NOT EXISTS round_settlements (
            round_id UUID CODEC(ZSTD(1)),
            article_id UUID CODEC(ZSTD(1)),
            result LowCardinality(String) CODEC(ZSTD(1)),
            total_credits_staked UInt32 CODEC(T64, ZSTD(1)),
            credible_credits UInt32 CODEC(T64, ZSTD(1)),
            not_credible_credits UInt32 CODEC(T64, ZSTD(1)),
            settled_at DateTime64(3) DEFAULT now64() CODEC(Delta, ZSTD(1))
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMM(settled_at)
        ORDER BY (settled_at, round_id)
    """)


# ── Materialized Views (real-time aggregation) ────────────────────────


def _create_materialized_views(client):
    # Live vote counts per round — auto-updated on every INSERT to votes
    client.command("""
        CREATE TABLE IF NOT EXISTS mv_round_vote_stats_store (
            round_id UUID,
            vote_choice LowCardinality(String),
            total_votes UInt64,
            total_credits UInt64
        ) ENGINE = SummingMergeTree()
        ORDER BY (round_id, vote_choice)
    """)
    client.command("""
        CREATE MATERIALIZED VIEW IF NOT EXISTS mv_round_vote_stats
        TO mv_round_vote_stats_store
        AS SELECT
            round_id,
            vote_choice,
            count() AS total_votes,
            sum(credits_staked) AS total_credits
        FROM votes
        GROUP BY round_id, vote_choice
    """)

    # Source credibility leaderboard — auto-updated on every INSERT to vote_logs
    client.command("""
        CREATE TABLE IF NOT EXISTS mv_source_activity_store (
            source_name String,
            total_articles UInt64,
            total_votes UInt64,
            total_credits UInt64
        ) ENGINE = SummingMergeTree()
        ORDER BY source_name
    """)
    client.command("""
        CREATE MATERIALIZED VIEW IF NOT EXISTS mv_source_activity
        TO mv_source_activity_store
        AS SELECT
            s.name AS source_name,
            uniq(v.article_id) AS total_articles,
            count() AS total_votes,
            sum(v.credits_staked) AS total_credits
        FROM vote_logs v
        INNER JOIN articles a ON v.article_id = a.article_id
        INNER JOIN sources s ON a.source_id = s.source_id
        GROUP BY s.name
    """)

    # Daily platform activity — auto-updated on every INSERT to vote_logs
    client.command("""
        CREATE TABLE IF NOT EXISTS mv_daily_activity_store (
            day Date,
            total_votes UInt64,
            unique_voters UInt64,
            total_credits UInt64
        ) ENGINE = SummingMergeTree()
        ORDER BY day
    """)
    client.command("""
        CREATE MATERIALIZED VIEW IF NOT EXISTS mv_daily_activity
        TO mv_daily_activity_store
        AS SELECT
            toDate(voted_at) AS day,
            count() AS total_votes,
            uniq(user_id) AS unique_voters,
            sum(credits_staked) AS total_credits
        FROM vote_logs
        GROUP BY day
    """)
