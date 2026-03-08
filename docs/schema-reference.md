# Credibility Staking Platform — Schema Reference

All tables are stored in **ClickHouse**. Mutable tables use `ReplacingMergeTree(updated_at)` and must be queried with `SELECT ... FINAL` for deduplication. Analytics tables use `MergeTree` or `SummingMergeTree`.

## Enums

| Enum Name | Values |
|---|---|
| `round_status` | `open`, `closed`, `settled` |
| `credibility_vote` | `credible`, `not_credible` |
| `tx_reason` | `STAKE`, `WIN`, `LOSE`, `REFUND`, `SIGNUP_BONUS`, `ADMIN_CREDIT`, `ADMIN_DEBIT` |

---

## Table: `sources`
Ground truth registry of all news sources. `is_credible` is the editorial preset used to score votes.

Engine: `ReplacingMergeTree(updated_at)`, ordered by `source_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `source_id` | `UUID` | NOT NULL | app-generated `uuid4()` | Primary Key |
| `name` | `String` | NOT NULL | — | Display name of the source |
| `domain` | `String` | NOT NULL | — | e.g. `nytimes.com` |
| `logo_url` | `Nullable(String)` | NULL | — | URL to source logo |
| `is_credible` | `UInt8` | NOT NULL | — | Editorial ground truth (0/1) |
| `community_credibility_pct` | `Nullable(Float64)` | NULL | `NULL` | Cached % of rounds voted correctly |
| `total_rounds` | `UInt32` | NOT NULL | `0` | Denormalized count for performance |
| `correctly_voted_rounds` | `UInt32` | NOT NULL | `0` | Denormalized count for performance |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |
| `updated_at` | `DateTime64(3)` | NOT NULL | `now64()` | Version column for ReplacingMergeTree |

---

## Table: `articles`
Each article belongs to one source. Source identity is hidden until round settlement.

Engine: `ReplacingMergeTree(updated_at)`, partitioned by `toYYYYMM(created_at)`, ordered by `article_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `article_id` | `UUID` | NOT NULL | app-generated `uuid4()` | Primary Key |
| `headline` | `String` | NOT NULL | — | Displayed to users during voting |
| `article_text` | `String` | NOT NULL | — | Full article body |
| `article_url` | `Nullable(String)` | NULL | — | Original URL, hidden until reveal |
| `source_id` | `UUID` | NOT NULL | — | FK → `sources.source_id` |
| `source` | `String` | NOT NULL | `''` | Denormalized source display name for filtering |
| `tags` | `Array(String)` | NOT NULL | `[]` | Topic tags for filtering (e.g. `["technology", "AI"]`) |
| `is_synthetic` | `UInt8` | NOT NULL | `0` | `1` = AI-generated article |
| `published_date` | `Nullable(DateTime64(3))` | NULL | — | Original publication date |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |
| `updated_at` | `DateTime64(3)` | NOT NULL | `now64()` | Version column for ReplacingMergeTree |

---

## Table: `article_back_sources`
Junction table. Tracks which sources an article itself cites.

Engine: `MergeTree()`, ordered by `(article_id, source_id)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `article_id` | `UUID` | NOT NULL | — | PK + FK → `articles.article_id` |
| `source_id` | `UUID` | NOT NULL | — | PK + FK → `sources.source_id` |
| `citation` | `Nullable(String)` | NULL | — | Optional quoted citation text |

---

## Table: `users`

Engine: `ReplacingMergeTree(updated_at)`, ordered by `user_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `user_id` | `UUID` | NOT NULL | Deterministic `uuid5()` from Google sub | Primary Key |
| `google_sub` | `String` | NOT NULL | — | Google OAuth subject identifier |
| `username` | `String` | NOT NULL | — | Display name from Google profile |
| `email` | `String` | NOT NULL | — | Email from Google profile |
| `picture_url` | `Nullable(String)` | NULL | — | Google profile picture URL |
| `credits` | `Int32` | NOT NULL | `100` | Live balance. Configurable via `DEFAULT_USER_CREDITS` env var |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |
| `updated_at` | `DateTime64(3)` | NOT NULL | `now64()` | Version column for ReplacingMergeTree |

---

## Table: `credit_transactions`
Immutable ledger of all credit movements. Source of truth for reconstructing any user's balance.

Engine: `MergeTree()`, partitioned by `toYYYYMM(created_at)`, ordered by `(created_at, tx_id)`. Projection `tx_by_user` orders by `(user_id, created_at)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `tx_id` | `UUID` | NOT NULL | app-generated `uuid4()` | Primary Key |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `amount` | `Int32` | NOT NULL | — | Positive = credit, negative = debit |
| `balance_after` | `Int32` | NOT NULL | — | Snapshot of balance after transaction |
| `reason` | `LowCardinality(String)` | NOT NULL | — | Enum: `STAKE`, `WIN`, `LOSE`, `REFUND`, `SIGNUP_BONUS`, `ADMIN_CREDIT`, `ADMIN_DEBIT` |
| `round_id` | `Nullable(UUID)` | NULL | `NULL` | FK → `rounds.round_id` (nullable) |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |

---

## Table: `rounds`
Core market entity. Each round is a voting window tied to one article.

Engine: `ReplacingMergeTree(updated_at)`, partitioned by `toYYYYMM(created_at)`, ordered by `round_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `round_id` | `UUID` | NOT NULL | app-generated `uuid4()` | Primary Key |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `opens_at` | `DateTime64(3)` | NOT NULL | — | Round open time |
| `closes_at` | `DateTime64(3)` | NOT NULL | — | Round close time. Must be > `opens_at` |
| `status` | `LowCardinality(String)` | NOT NULL | `'open'` | Enum: `open`, `closed`, `settled` |
| `result` | `LowCardinality(Nullable(String))` | NULL | `NULL` | Winning side. Populated at settlement |
| `total_credits_staked` | `UInt32` | NOT NULL | `0` | Sum of all stakes |
| `credible_credits` | `UInt32` | NOT NULL | `0` | Stakes on `credible` side |
| `not_credible_credits` | `UInt32` | NOT NULL | `0` | Stakes on `not_credible` side |
| `settled_at` | `Nullable(DateTime64(3))` | NULL | `NULL` | Timestamp of settlement |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |
| `updated_at` | `DateTime64(3)` | NOT NULL | `now64()` | Version column for ReplacingMergeTree |

---

## Table: `votes`
One vote per user per round.

Engine: `ReplacingMergeTree(updated_at)`, partitioned by `toYYYYMM(voted_at)`, ordered by `vote_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `vote_id` | `UUID` | NOT NULL | app-generated `uuid4()` | Primary Key |
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id`. Denormalized for query convenience |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `vote_choice` | `LowCardinality(String)` | NOT NULL | — | Enum: `credible`, `not_credible` |
| `credits_staked` | `UInt32` | NOT NULL | — | Must be > 0. Locked at vote time |
| `payout_received` | `Nullable(Int32)` | NULL | `NULL` | Filled at settlement |
| `is_correct` | `Nullable(UInt8)` | NULL | `NULL` | Filled at settlement (0/1) |
| `voted_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |
| `updated_at` | `DateTime64(3)` | NOT NULL | `now64()` | Version column for ReplacingMergeTree |

---

## Table: `comments`
Supports flat and threaded comments via `parent_comment_id`.

Engine: `ReplacingMergeTree(updated_at)`, ordered by `comment_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `comment_id` | `UUID` | NOT NULL | `generateUUIDv4()` | Primary Key |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `parent_comment_id` | `Nullable(UUID)` | NULL | `NULL` | FK → `comments.comment_id`. `NULL` = top-level |
| `content` | `String` | NOT NULL | — | 1-5,000 characters |
| `upvotes` | `Int32` | NOT NULL | `0` | Denormalized count, synced from `comment_upvotes` |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |
| `updated_at` | `DateTime64(3)` | NOT NULL | `now64()` | Version column for ReplacingMergeTree |

---

## Table: `comment_upvotes`
Junction table. Prevents duplicate upvotes.

Engine: `MergeTree()`, ordered by `(comment_id, user_id)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `comment_id` | `UUID` | NOT NULL | — | PK + FK → `comments.comment_id` |
| `user_id` | `UUID` | NOT NULL | — | PK + FK → `users.user_id` |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |

---

## Analytics Tables

The following tables store denormalized or append-only data optimized for analytical queries.

### Table: `article_chains`
Source lineage chain for articles. Tracks the citation graph position of each article within a chain of related content.

Engine: `MergeTree()`, partitioned by `toYYYYMM(created_at)`, ordered by `(created_at, article_id)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `chain_id` | `UUID` | NOT NULL | — | Groups related articles into a chain |
| `source_name` | `String` | NOT NULL | — | Denormalized source display name |
| `headline` | `String` | NOT NULL | — | Denormalized article headline |
| `position` | `UInt8` | NOT NULL | — | 0-indexed position in the chain |
| `is_credible` | `UInt8` | NOT NULL | — | Denormalized ground truth from source (0/1) |
| `created_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |

---

### Table: `vote_logs`
Append-only vote log for analytics pipelines. Rows are written at vote time and never updated. Has a **1-year TTL** — rows are automatically dropped after 12 months.

Engine: `MergeTree()`, partitioned by `toYYYYMM(voted_at)`, ordered by `(voted_at, round_id)`. Projection `vote_logs_by_round` orders by `(round_id, voted_at)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `vote_id` | `UUID` | NOT NULL | — | FK → `votes.vote_id` |
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `vote_choice` | `LowCardinality(String)` | NOT NULL | — | Enum: `credible`, `not_credible` |
| `credits_staked` | `UInt32` | NOT NULL | — | Must be > 0 |
| `voted_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |

---

### Table: `round_settlements`
Immutable snapshot of each round at settlement time. One row per settled round.

Engine: `MergeTree()`, partitioned by `toYYYYMM(settled_at)`, ordered by `(settled_at, round_id)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `result` | `LowCardinality(String)` | NOT NULL | — | Winning side: `credible` or `not_credible` |
| `total_credits_staked` | `UInt32` | NOT NULL | — | Sum of all stakes at settlement |
| `credible_credits` | `UInt32` | NOT NULL | — | Credits staked on `credible` |
| `not_credible_credits` | `UInt32` | NOT NULL | — | Credits staked on `not_credible` |
| `settled_at` | `DateTime64(3)` | NOT NULL | `now64()` | — |

---

## Materialized Views

Materialized views provide real-time aggregations that are incrementally updated on every `INSERT` to their source tables. Each MV writes into a dedicated store table using `SummingMergeTree` (automatically sums numeric columns on merge).

### MV: `mv_round_vote_stats` → `mv_round_vote_stats_store`
Live vote counts and credit totals per round, split by vote choice. Source table: `votes`.

Engine: `SummingMergeTree()`, ordered by `(round_id, vote_choice)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `vote_choice` | `LowCardinality(String)` | NOT NULL | — | Enum: `credible`, `not_credible` |
| `total_votes` | `UInt64` | NOT NULL | — | Summed count of votes |
| `total_credits` | `UInt64` | NOT NULL | — | Summed credits staked |

---

### MV: `mv_source_activity` → `mv_source_activity_store`
Source credibility leaderboard. Aggregates unique articles, vote counts, and credits by source name. Source table: `vote_logs` joined with `articles` and `sources`.

Engine: `SummingMergeTree()`, ordered by `source_name`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `source_name` | `String` | NOT NULL | — | Source display name (from `sources.name`) |
| `total_articles` | `UInt64` | NOT NULL | — | Approximate unique article count |
| `total_votes` | `UInt64` | NOT NULL | — | Summed vote count |
| `total_credits` | `UInt64` | NOT NULL | — | Summed credits staked |

---

### MV: `mv_daily_activity` → `mv_daily_activity_store`
Daily platform activity summary. Tracks votes, unique voters, and credits per day. Source table: `vote_logs`.

Engine: `SummingMergeTree()`, ordered by `day`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `day` | `Date` | NOT NULL | — | Calendar date |
| `total_votes` | `UInt64` | NOT NULL | — | Summed vote count |
| `unique_voters` | `UInt64` | NOT NULL | — | Approximate unique voter count |
| `total_credits` | `UInt64` | NOT NULL | — | Summed credits staked |

---

## Derived Analytics: Source Confusion Matrix

The `GET /analytics/sources/{source_url}` endpoint computes a **confusion matrix** at query time (not stored). It compares each user's `vote_choice` (prediction) against the source's `is_credible` ground truth:

| | Source is credible (`is_credible = 1`) | Source is not credible (`is_credible = 0`) |
|---|---|---|
| **User voted `credible`** | True Positive (TP) | False Positive (FP) |
| **User voted `not_credible`** | False Negative (FN) | True Negative (TN) |

**Returned metrics:**

| Metric | Formula | Description |
|---|---|---|
| `tp`, `fn`, `tn`, `fp` | `countIf(...)` | Raw confusion matrix counts |
| `tp_percentage` | `TP / total_votes * 100` | % of votes that were true positives |
| `fn_percentage` | `FN / total_votes * 100` | % of votes that were false negatives |
| `tn_percentage` | `TN / total_votes * 100` | % of votes that were true negatives |
| `fp_percentage` | `FP / total_votes * 100` | % of votes that were false positives |
| `public_win_rate` | `(TP + TN) / total_votes * 100` | Overall crowd accuracy |
| `source_credibility_score` | `credible_articles / total_articles * 100` | % of articles from credible sources |

The query joins `votes FINAL` → `articles FINAL` → `sources FINAL` (all `ReplacingMergeTree`) filtered by `sources.domain`, cross-joined with article-level credibility counts. Division-by-zero returns `0.0`.

---

## Foreign Key Map

| Table | Column | References |
|---|---|---|
| `articles` | `source_id` | `sources.source_id` |
| `article_back_sources` | `article_id` | `articles.article_id` |
| `article_back_sources` | `source_id` | `sources.source_id` |
| `credit_transactions` | `user_id` | `users.user_id` |
| `credit_transactions` | `round_id` | `rounds.round_id` |
| `rounds` | `article_id` | `articles.article_id` |
| `votes` | `round_id` | `rounds.round_id` |
| `votes` | `article_id` | `articles.article_id` |
| `votes` | `user_id` | `users.user_id` |
| `comments` | `article_id` | `articles.article_id` |
| `comments` | `user_id` | `users.user_id` |
| `comments` | `parent_comment_id` | `comments.comment_id` |
| `comment_upvotes` | `comment_id` | `comments.comment_id` |
| `comment_upvotes` | `user_id` | `users.user_id` |
| `article_chains` | `article_id` | `articles.article_id` |
| `vote_logs` | `vote_id` | `votes.vote_id` |
| `vote_logs` | `round_id` | `rounds.round_id` |
| `vote_logs` | `article_id` | `articles.article_id` |
| `vote_logs` | `user_id` | `users.user_id` |
| `round_settlements` | `round_id` | `rounds.round_id` |
| `round_settlements` | `article_id` | `articles.article_id` |
| `mv_round_vote_stats_store` | `round_id` | `rounds.round_id` |
