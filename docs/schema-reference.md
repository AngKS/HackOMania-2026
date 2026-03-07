# Credibility Staking Platform — Schema Reference

## Enums

| Enum Name | Values |
|---|---|
| `round_status` | `open`, `closed`, `settled` |
| `credibility_vote` | `credible`, `not_credible` |
| `tx_reason` | `STAKE`, `WIN`, `LOSE`, `REFUND`, `SIGNUP_BONUS`, `ADMIN_CREDIT`, `ADMIN_DEBIT` |

---

## Table: `sources`
Ground truth registry of all news sources. `is_credible` is the editorial preset used to score votes.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `source_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `name` | `VARCHAR(255)` | NOT NULL | — | Display name of the source |
| `domain` | `VARCHAR(255)` | NOT NULL | — | Unique. e.g. `nytimes.com` |
| `logo_url` | `TEXT` | NULL | — | URL to source logo |
| `is_credible` | `BOOLEAN` | NOT NULL | — | Editorial ground truth |
| `community_credibility_pct` | `FLOAT` | NULL | `NULL` | Cached % of rounds voted correctly |
| `total_rounds` | `INTEGER` | NOT NULL | `0` | Denormalized count for performance |
| `correctly_voted_rounds` | `INTEGER` | NOT NULL | `0` | Denormalized count for performance |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

---

## Table: `articles`
Each article belongs to one source. Source identity is hidden until round settlement.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `article_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `headline` | `TEXT` | NOT NULL | — | Displayed to users during voting |
| `article_text` | `TEXT` | NOT NULL | — | Full article body |
| `article_url` | `TEXT` | NULL | — | Original URL, hidden until reveal |
| `source_id` | `UUID` | NOT NULL | — | FK → `sources.source_id` |
| `is_synthetic` | `BOOLEAN` | NOT NULL | `FALSE` | `TRUE` = AI-generated article |
| `published_date` | `TIMESTAMPTZ` | NULL | — | Original publication date |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | Auto-updated via trigger |

---

## Table: `article_back_sources`
Junction table. Tracks which sources an article itself cites. Replaces the `Array<Source ID>` anti-pattern.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `article_id` | `UUID` | NOT NULL | — | PK + FK → `articles.article_id` |
| `source_id` | `UUID` | NOT NULL | — | PK + FK → `sources.source_id` |
| `citation` | `TEXT` | NULL | — | Optional quoted citation text |

---

## Table: `users`

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `user_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `username` | `VARCHAR(64)` | NOT NULL | — | Unique |
| `email` | `VARCHAR(255)` | NOT NULL | — | Unique |
| `credits` | `INTEGER` | NOT NULL | `100` | Live balance. Must be ≥ 0 |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | Auto-updated via trigger |

---

## Table: `credit_transactions`
Immutable ledger of all credit movements. Source of truth for reconstructing any user's balance.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `tx_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `amount` | `INTEGER` | NOT NULL | — | Positive = credit, negative = debit |
| `balance_after` | `INTEGER` | NOT NULL | — | Snapshot of balance after transaction |
| `reason` | `tx_reason` | NOT NULL | — | Enum: `STAKE`, `WIN`, `LOSE`, `REFUND`, `SIGNUP_BONUS`, `ADMIN_CREDIT`, `ADMIN_DEBIT` |
| `round_id` | `UUID` | NULL | `NULL` | FK → `rounds.round_id` (nullable) |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

---

## Table: `rounds`
Core market entity. Each round is a 3-hour voting window tied to one article.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `round_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `opens_at` | `TIMESTAMPTZ` | NOT NULL | — | Round open time |
| `closes_at` | `TIMESTAMPTZ` | NOT NULL | — | Round close time. Must be > `opens_at` |
| `status` | `round_status` | NOT NULL | `'open'` | Enum: `open`, `closed`, `settled` |
| `result` | `credibility_vote` | NULL | `NULL` | Winning side. Populated at settlement |
| `total_credits_staked` | `INTEGER` | NOT NULL | `0` | Sum of all stakes. Trigger-maintained |
| `credible_credits` | `INTEGER` | NOT NULL | `0` | Stakes on `credible` side. Trigger-maintained |
| `not_credible_credits` | `INTEGER` | NOT NULL | `0` | Stakes on `not_credible` side. Trigger-maintained |
| `settled_at` | `TIMESTAMPTZ` | NULL | `NULL` | Timestamp of settlement |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

---

## Table: `votes`
One vote per user per round, enforced by `UNIQUE(user_id, round_id)`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `vote_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id`. Denormalized for query convenience |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `vote_choice` | `credibility_vote` | NOT NULL | — | Enum: `credible`, `not_credible` |
| `credits_staked` | `INTEGER` | NOT NULL | — | Must be > 0. Locked at vote time |
| `payout_received` | `INTEGER` | NULL | `NULL` | Filled at settlement |
| `is_correct` | `BOOLEAN` | NULL | `NULL` | Filled at settlement |
| `voted_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

---

## Table: `comments`
Supports flat and threaded comments via `parent_comment_id`.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `comment_id` | `UUID` | NOT NULL | `gen_random_uuid()` | Primary Key |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `parent_comment_id` | `UUID` | NULL | `NULL` | FK → `comments.comment_id`. `NULL` = top-level |
| `content` | `TEXT` | NOT NULL | — | 1–5,000 characters |
| `upvotes` | `INTEGER` | NOT NULL | `0` | Denormalized count, synced from `comment_upvotes` |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |
| `updated_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | Auto-updated via trigger |

---

## Table: `comment_upvotes`
Junction table. Prevents duplicate upvotes and enables toggling.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `comment_id` | `UUID` | NOT NULL | — | PK + FK → `comments.comment_id` |
| `user_id` | `UUID` | NOT NULL | — | PK + FK → `users.user_id` |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

---

## Analytics Tables

The following tables store denormalized or append-only data optimized for analytical queries. They are populated by application logic (not by materialized views).

### Table: `article_chains`
Source lineage chain for articles. Tracks the citation graph position of each article within a chain of related content.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `chain_id` | `UUID` | NOT NULL | — | Groups related articles into a chain |
| `source_name` | `TEXT` | NOT NULL | — | Denormalized source display name |
| `headline` | `TEXT` | NOT NULL | — | Denormalized article headline |
| `position` | `SMALLINT` | NOT NULL | — | 0-indexed position in the chain |
| `is_credible` | `BOOLEAN` | NOT NULL | — | Denormalized ground truth from source |
| `created_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

Engine: `MergeTree`, partitioned by month on `created_at`, ordered by `(created_at, article_id)`.

---

### Table: `vote_logs`
Append-only vote log for analytics pipelines. Rows are written at vote time and never updated. Has a **1-year TTL** — rows are automatically dropped after 12 months.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `vote_id` | `UUID` | NOT NULL | — | FK → `votes.vote_id` |
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `user_id` | `UUID` | NOT NULL | — | FK → `users.user_id` |
| `vote_choice` | `credibility_vote` | NOT NULL | — | Enum: `credible`, `not_credible` |
| `credits_staked` | `INTEGER` | NOT NULL | — | Must be > 0 |
| `voted_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

Engine: `MergeTree`, partitioned by month on `voted_at`, ordered by `(voted_at, round_id)`. Projection `vote_logs_by_round` re-orders by `(round_id, voted_at)`.

---

### Table: `round_settlements`
Immutable snapshot of each round at settlement time. One row per settled round.

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `article_id` | `UUID` | NOT NULL | — | FK → `articles.article_id` |
| `result` | `credibility_vote` | NOT NULL | — | Winning side: `credible` or `not_credible` |
| `total_credits_staked` | `INTEGER` | NOT NULL | — | Sum of all stakes at settlement |
| `credible_credits` | `INTEGER` | NOT NULL | — | Credits staked on `credible` |
| `not_credible_credits` | `INTEGER` | NOT NULL | — | Credits staked on `not_credible` |
| `settled_at` | `TIMESTAMPTZ` | NOT NULL | `now()` | — |

Engine: `MergeTree`, partitioned by month on `settled_at`, ordered by `(settled_at, round_id)`.

---

## Materialized Views

Materialized views provide real-time aggregations that are incrementally updated on every `INSERT` to their source tables. Each MV writes into a dedicated store table using `SummingMergeTree` (automatically sums numeric columns on merge).

### MV: `mv_round_vote_stats` → `mv_round_vote_stats_store`
Live vote counts and credit totals per round, split by vote choice. Source table: `votes`.

**Store table columns:**

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `round_id` | `UUID` | NOT NULL | — | FK → `rounds.round_id` |
| `vote_choice` | `credibility_vote` | NOT NULL | — | Enum: `credible`, `not_credible` |
| `total_votes` | `BIGINT` | NOT NULL | — | Summed count of votes |
| `total_credits` | `BIGINT` | NOT NULL | — | Summed credits staked |

Engine: `SummingMergeTree`, ordered by `(round_id, vote_choice)`.

---

### MV: `mv_source_activity` → `mv_source_activity_store`
Source credibility leaderboard. Aggregates unique articles, vote counts, and credits by source name. Source table: `vote_logs` joined with `articles` and `sources`.

**Store table columns:**

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `source_name` | `TEXT` | NOT NULL | — | Source display name (from `sources.name`) |
| `total_articles` | `BIGINT` | NOT NULL | — | Approximate unique article count |
| `total_votes` | `BIGINT` | NOT NULL | — | Summed vote count |
| `total_credits` | `BIGINT` | NOT NULL | — | Summed credits staked |

Engine: `SummingMergeTree`, ordered by `source_name`.

---

### MV: `mv_daily_activity` → `mv_daily_activity_store`
Daily platform activity summary. Tracks votes, unique voters, and credits per day. Source table: `vote_logs`.

**Store table columns:**

| Column | Data Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `day` | `DATE` | NOT NULL | — | Calendar date |
| `total_votes` | `BIGINT` | NOT NULL | — | Summed vote count |
| `unique_voters` | `BIGINT` | NOT NULL | — | Approximate unique voter count |
| `total_credits` | `BIGINT` | NOT NULL | — | Summed credits staked |

Engine: `SummingMergeTree`, ordered by `day`.

---

## Derived Analytics: Source Confusion Matrix

The `GET /analytics/sources/{source_url}` endpoint computes a **confusion matrix** at query time (not stored). It compares each user's `vote_choice` (prediction) against the source's `is_credible` ground truth:

| | Source is credible (`is_credible = TRUE`) | Source is not credible (`is_credible = FALSE`) |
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
