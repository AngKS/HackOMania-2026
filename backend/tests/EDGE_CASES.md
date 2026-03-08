# Edge Cases Analysis — TruthStake Backend

Identified through comprehensive pytest coverage of all FastAPI endpoints and service-layer logic. Each edge case is categorized by severity, described with its root cause, and paired with three solution approaches.

---

## 1. Division-by-Zero in Payout Calculation

**Severity:** Critical — can crash settlement and lock user funds permanently.

**Description:**
When all voters bet on the losing side, `winning_side` equals `0`. The payout formula `(stake * total_pool) // winning_side` triggers a `ZeroDivisionError`. Settlement aborts mid-transaction: the round is marked `closed` but never reaches `settled`, votes are never resolved, and staked credits are permanently lost.

**Where:** `backend/services/settlement_service.py:80`
```python
if vote_correct and winning_side > 0:
    payout = (stake * total_pool) // winning_side
else:
    payout = 0
```

**Current state:** The code guards with `winning_side > 0`, so the crash is already prevented. However, the economic outcome is questionable — when everyone loses, the total pool vanishes with no redistribution.

### Solutions

**A. Refund on no-winner rounds (recommended)**
When `winning_side == 0`, refund all participants their original stake. No one profited from the information, so credits return to pre-round balances. Add a `REFUND` credit transaction for each vote with `payout = credits_staked`.

**B. House-pool rollover**
Accumulate unclaimed pools into a platform reserve. Roll the balance into the next round on the same article or source, increasing the incentive for future participation. Requires a new `platform_reserve` table or a system-user credit balance.

**C. Proportional partial loss**
Instead of total loss, apply a penalty factor (e.g., 50% loss). Return half the stake to each loser. This softens the blow for new users who may all pick the same side on ambiguous articles, reducing churn risk.

---

## 2. Integer Overflow in Credit Arithmetic

**Severity:** High — can produce incorrect balances or negative payouts.

**Description:**
Credit amounts are Python `int` (unbounded), but ClickHouse stores them as `Int64`. If a winning voter's stake is very large relative to the losing side, the formula `(stake * total_pool)` can exceed `2^63 - 1` before the integer division. ClickHouse will silently overflow, producing a negative or wrapped value that gets written to the user's balance.

**Example:** stake = 5×10¹⁸, total_pool = 5×10¹⁸ → intermediate product = 2.5×10³⁷, which overflows `Int64`.

**Where:** `backend/services/settlement_service.py:80` and `backend/services/vote_service.py:171` (balance deduction).

### Solutions

**A. Cap maximum stake per vote**
Enforce a `MAX_CREDITS_STAKED` constant (e.g., 10,000) validated both in the Pydantic model (`Field(gt=0, le=MAX_CREDITS_STAKED)`) and in `place_vote()`. This bounds the intermediate product to a safe range and also improves game balance.

**B. Use `Decimal128` in ClickHouse**
Switch credit columns from `Int64` to `Decimal128(0)` which supports up to 38 significant digits. Update the Python service layer to use `decimal.Decimal` for all arithmetic. This is correct but adds serialization complexity.

**C. Validate intermediate products before write**
Add a guard in `settle_round` before computing payout:
```python
intermediate = stake * total_pool
if intermediate > 2**63 - 1:
    raise ValueError("Payout overflow — contact admin")
```
Log the incident and flag the round for manual resolution. Least invasive change, but defers the problem rather than solving it structurally.

---

## 3. Race Condition: Duplicate Votes Under Concurrency

**Severity:** High — users can double-stake and drain more credits than they own.

**Description:**
The vote placement flow uses a check-then-act pattern:
1. Query: "Has this user already voted?"
2. If not, insert the vote and deduct credits.

Two concurrent requests from the same user can both pass step 1 before either completes step 2. ClickHouse's `ReplacingMergeTree` deduplicates on `vote_id` (which is unique per request), not on `(user_id, round_id)`, so both votes persist until the next merge. Meanwhile, credits are deducted twice — potentially below zero.

**Where:** `backend/services/vote_service.py:130-247`

### Solutions

**A. Application-level locking (recommended)**
Use an in-memory lock keyed on `(user_id, round_id)` via `asyncio.Lock` or a concurrent dictionary. This serializes vote attempts per user per round at zero infrastructure cost. Sufficient for single-process deployments.
```python
_vote_locks: dict[tuple, asyncio.Lock] = {}

async def place_vote(...):
    key = (user_id, round_id)
    lock = _vote_locks.setdefault(key, asyncio.Lock())
    async with lock:
        # existing check-then-act logic
```

**B. Unique constraint via ClickHouse projection**
Create a `ReplacingMergeTree` table `user_round_votes` keyed on `(user_id, round_id)` with a single row per pair. Before inserting a vote, attempt an insert into this table and query it back with `FINAL`. If a row already exists, reject. This moves the uniqueness guarantee to the storage layer, working across multiple app instances.

**C. Distributed lock with Redis**
Use a Redis `SET NX` lock with TTL on `vote:{user_id}:{round_id}`. This works in multi-process and multi-node deployments. Requires adding Redis as an infrastructure dependency but is the standard solution for distributed mutual exclusion.

---

## 4. Stale Balance Reads (Read-Your-Writes Consistency)

**Severity:** High — users can overspend credits across rapid sequential votes.

**Description:**
ClickHouse is an OLAP database optimized for batch analytics, not transactional consistency. `ReplacingMergeTree` deduplication happens asynchronously during background merges, not at insert time. When the service reads `users FINAL` to check the balance, the `FINAL` modifier forces a merge at query time — but this is eventually consistent and can still race with a just-inserted row that hasn't been flushed.

A user with 100 credits who rapidly votes 60 + 60 in two rounds could succeed in both if the second read happens before the first deduction is visible.

**Where:** `backend/services/vote_service.py:156-166`

### Solutions

**A. Maintain authoritative balance in PostgreSQL (recommended)**
Move `users.credits` and `credit_transactions` to PostgreSQL with `SELECT ... FOR UPDATE` row-level locking. Keep ClickHouse for analytics (vote aggregations, daily summaries). This is the architecturally correct split — transactional data in a transactional database.

**B. Optimistic concurrency with version column**
Add a `version UInt64` column to the `users` table. On every balance update, increment the version. Before deducting, read the current version, then insert the new row only if `version = expected_version`. Check with a follow-up `FINAL` query. If the version has changed, retry or reject.

**C. In-memory credit cache with atomic operations**
Maintain a thread-safe in-memory balance cache (e.g., Python `dict` protected by locks). Deduct from the cache first (atomic), then persist to ClickHouse. On startup, hydrate the cache from `users FINAL`. This is fast but only works for single-process deployments and risks data loss on crash.

---

## 5. Settlement of a Round That Is Still Open

**Severity:** Medium — can settle a round while votes are still being accepted.

**Description:**
`settle_round()` accepts rounds with `status = "open"`. It closes the round inline and then immediately processes payouts. But between the close-insert and the vote-fetch, a concurrent vote could land — the vote is inserted into a round that was just closed (the `place_vote` check reads a stale `status = "open"`). This vote's credits are deducted but never included in settlement.

**Where:** `backend/services/settlement_service.py:27-39`

### Solutions

**A. Two-phase settlement with delay (recommended)**
Separate closing from settling:
1. A `/rounds/{id}/close` endpoint sets `status = "closed"`.
2. Settlement only proceeds if `status = "closed"` (never `"open"`).
3. Add a grace period (e.g., 5 seconds) between close and settle to let in-flight votes complete.

The auto-close background task already handles expiration — extend it to enforce the close → wait → settle sequence.

**B. Atomic close-and-snapshot**
When settling, first close the round with an insert, then use `OPTIMIZE TABLE votes FINAL` to force a merge and read a consistent snapshot. This ensures no in-flight votes are missed. However, `OPTIMIZE ... FINAL` is expensive and blocks the table.

**C. Timestamp-based vote cutoff**
Record a `closed_at` timestamp when closing. During settlement, only include votes where `voted_at <= closed_at`. Any vote inserted after the cutoff is refunded via a `REFUND` credit transaction. This is eventual-consistency-friendly and doesn't require locking.

---

## 6. Unvalidated Parent Comment ID

**Severity:** Low — data integrity issue, no security impact.

**Description:**
When creating a threaded reply, `parent_comment_id` is accepted as any valid UUID. The service never checks whether:
- The parent comment actually exists.
- The parent comment belongs to the same article.

This allows orphan reply chains and cross-article threading, which breaks frontend rendering of comment trees.

**Where:** `backend/services/comment_service.py:63-112`

### Solutions

**A. Validate parent exists and matches article (recommended)**
Before inserting, query `comments FINAL WHERE comment_id = {parent_id} AND article_id = {article_id}`. If no rows, return 400. Simple, correct, one extra query.

**B. Foreign-key-like constraint table**
Create a `comment_ids` table (plain `MergeTree`, keyed on `comment_id`) that is append-only. Before inserting a reply, check membership. This is faster than `FINAL` on the full comments table and acts as a lightweight FK index.

**C. Client-side validation only**
Accept any `parent_comment_id` on the backend but let the frontend filter out orphans. This is the lowest-effort approach and acceptable if comment threading is non-critical, but it shifts the burden to every client implementation.

---

## 7. No Rate Limiting on Vote and Comment Endpoints

**Severity:** Medium — enables credit manipulation and spam.

**Description:**
There is no rate limiting on any endpoint. While the duplicate-vote check prevents multiple votes per round, a malicious user can:
- Spam comments (no per-user throttle, `POST /articles/{id}/comments`).
- Create rounds rapidly if the previous one was just settled (`POST /rounds`).
- Hammer the SSE streaming endpoints, exhausting server connections.

**Where:** All routers — no middleware or dependency for rate limiting.

### Solutions

**A. FastAPI dependency with in-memory rate limiter (recommended)**
Use `slowapi` or a custom dependency that tracks requests per user (from JWT `sub` claim) per endpoint. Example: 1 vote/second, 5 comments/minute, 1 round creation/minute. No infrastructure dependency; works for single-instance deployments.

**B. Reverse-proxy rate limiting**
Configure rate limits at the infrastructure level (nginx `limit_req_zone`, Cloudflare rate rules, or API Gateway throttling). This is transparent to the application, handles distributed deployments, and catches abuse before it reaches the app.

**C. Token-bucket middleware**
Implement a Redis-backed token bucket (`fastapi-limiter`). Each user gets a bucket that refills at a fixed rate. Requests consume tokens; empty bucket = 429. This scales across instances and provides per-user fairness.

---

## 8. SSE Stream Memory Leak on Disconnected Clients

**Severity:** Medium — can exhaust server memory under load.

**Description:**
The SSE endpoints (`/rounds/{id}/stream`, `/articles/{id}/comments/stream`) poll ClickHouse every 3 seconds in an infinite loop. Disconnect detection relies on `request.is_disconnected()`, which is only checked at the top of each loop iteration. If a client disconnects mid-sleep, the generator continues running until the next check — and if ClickHouse queries are slow, generators accumulate.

Under sustained load with many transient clients, this creates a growing pool of orphaned async generators consuming memory and database connections.

**Where:** `backend/routers/votes.py:81-94`, `backend/routers/comments.py:36-57`

### Solutions

**A. Add timeout and max-iteration limits (recommended)**
Cap each SSE stream to a maximum duration (e.g., 30 minutes) or iteration count. After the limit, send a `stream_end` event and close. Clients can reconnect. This bounds resource consumption per stream.
```python
async def event_generator():
    for _ in range(600):  # 600 × 3s = 30 min max
        if await request.is_disconnected():
            break
        ...
```

**B. Use WebSockets instead of SSE**
Replace SSE with WebSocket connections, which have proper disconnect detection via protocol-level close frames. FastAPI supports WebSockets natively. The server immediately knows when a client disconnects, and cleanup is deterministic.

**C. Connection registry with reaper task**
Maintain a registry of active SSE connections with timestamps. A background task periodically checks for connections older than a threshold or those whose client has disconnected, and cancels their async tasks. This is more complex but doesn't require protocol changes.
