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
