
# Product Requirements Document (PRD): TruthStake (Educational News Credibility Platform)

## 1. Project Overview & Desired Outcomes

**Project Description:**

An educational community platform featuring a prediction-market (Polymarket-style) interface where users stake credits on the credibility of news headlines and articles. The platform aims to educate users on media literacy and discerning between real and synthetic/fake news through gamified financial mechanics (staking credits) and community discourse.

**Desired Outcomes:**

- **Educational Impact:** Improve users' ability to identify credible news sources and evaluate back-sources.

- **High Engagement:** Drive continuous participation through configurable market cycles and gamified credit systems.

- **Community Building:** Foster healthy, analytical discourse via article-specific threaded comment sections.

- **Source Transparency:** Provide an ongoing public visualization of news source reliability based on community voting vs. actual credibility.


## Technology Stack

|**Component**|**Technology**|**Purpose & Implementation in TruthStake**|
|---|---|---|
|**Core Framework**|**Next.js**|Provides Server-Side Rendering (SSR) for fast initial load times and strong SEO for the public-facing pages (like the educational dashboard and source visualization).|
|**Routing**|**TanStack Router**|Manages type-safe routing across the application, ensuring seamless navigation between active markets, blind article views, and user profiles.|
|**UI Components & Styling**|**shadcn/ui + Tailwind CSS**|Enables rapid development of a clean, highly customizable, and responsive Polymarket-style interface. Tailwind handles utility-first styling, while shadcn provides accessible base components.|
|**Animations**|**GSAP (GreenSock)**|Powers complex, high-performance animations for the gamified staking interactions (e.g., credit deduction sequences, dynamic progress bars for market windows, and payout celebrations).|
|**Form Management**|**TanStack Form**|Handles robust, type-safe form state management and validation for user inputs, specifically for the staking interface and comment submissions.|
|**API Client**|**Axios**|Manages asynchronous HTTP requests to the FastAPI backend to fetch market data, submit stakes, and post community comments.|
|**Authentication**|**Google Login (OAuth)**|Provides a frictionless, secure single sign-on (SSO) experience, lowering the barrier to entry for new users joining the community.|

## Backend Architecture

|**Component**|**Technology**|**Purpose & Implementation in TruthStake**|
|---|---|---|
|**Core Framework**|**Python FastAPI**|Delivers a high-performance, asynchronous REST API to handle rapid market requests, automated round closures, and real-time staking calculations.|
|**Data Validation**|**Pydantic v2**|Works directly with FastAPI to enforce strict data validation and serialization (e.g., ensuring a user cannot stake a negative credit amount or submit an invalid vote type).|
|**Authentication Middleware**|**OAuth2 / JWT**|Secures API endpoints, ensuring that only authenticated users (via Google Login tokens) can place stakes or post comments. Admin endpoints use API-key authentication via `X-Admin-Key` header.|
|**Observability**|**OpenTelemetry → ClickHouse**|Full observability stack (traces, structured logs, metrics) using OpenTelemetry SDK, exporting OTLP directly to ClickHouse Cloud's native endpoint. No separate OTel Collector needed.|
|**Real-time Updates**|**Server-Sent Events (SSE)**|Unidirectional server→client streaming for live vote odds and comment updates. Uses `sse-starlette` with polling intervals and capped iterations (30 min max) to prevent memory leaks.|

## Database & Infrastructure

|**Component**|**Technology**|**Purpose & Implementation in TruthStake**|
|---|---|---|
|**Database**|**ClickHouse Cloud**|Sole database for both transactional and analytical workloads. Uses `ReplacingMergeTree(updated_at)` for mutable tables (queried with `SELECT ... FINAL`), `MergeTree` for append-only logs, and `SummingMergeTree` for real-time aggregation via materialized views.|
|**Observability Store**|**ClickHouse Cloud (OTLP)**|Same ClickHouse instance receives OpenTelemetry telemetry (traces, logs, metrics) via its native OTLP HTTP endpoint on port 8443. Tables (`otel_traces`, `otel_logs`, `otel_metrics_*`) are auto-created on first ingest.|

## Developer Tooling

### Backend (Python)

|**Tool**|**Technology**|**Purpose & Usage in TruthStake**|
|---|---|---|
|**Package & Environment Manager**|**uv**|Replaces pip/venv/poetry with a single, Rust-based tool. Used for creating virtual environments, installing dependencies (`uv add`), and running scripts (`uv run`). Lock file (`uv.lock`) is committed to guarantee reproducible builds.|
|**Type Checking**|**pyright (strict mode)**|Runs in strict mode. Enforces exhaustive type annotations, catches `None`-safety issues, and validates Pydantic model usage at static analysis time.|
|**Runtime Validation**|**Pydantic v2**|All request bodies, response models, and internal data structures are typed Pydantic `BaseModel` subclasses. `Field()` constraints enforce domain rules (e.g., `credits_staked > 0`, `le=10_000`).|
|**Linting & Formatting**|**Ruff**|Single tool replacing flake8, isort, and black. Configured in `pyproject.toml`.|

**Key conventions:**
- All FastAPI route handlers must have fully annotated parameters and return types.
- `Optional[T]` is forbidden — use `T | None` (Python 3.10+ union syntax) with explicit `None` checks.
- Pydantic models live in `backend/schemas.py`.
- `uv run pytest` is the standard command for running the test suite.
- All Python commands must use `uv`. Never use raw `pip`, `python`, or `venv` directly.

### Frontend (TypeScript / Next.js)

|**Tool**|**Technology**|**Purpose & Usage in TruthStake**|
|---|---|---|
|**Language**|**TypeScript (strict)**|`tsconfig.json` has `"strict": true`, enabling `strictNullChecks`, `noImplicitAny`, and `strictFunctionTypes`.|
|**Runtime Schema Validation**|**Zod**|Used to validate all data crossing trust boundaries: API responses, form inputs, and URL search params. Zod schemas are the single source of truth for shared types — inferred with `z.infer<typeof Schema>`.|
|**Linting & Formatting**|**ESLint + Prettier**|ESLint configured with `@typescript-eslint/recommended-type-checked` rules for type-aware linting.|

**Key conventions:**
- `unknown` is preferred over `any` for unvalidated external data.
- API response types are never cast — they are always parsed through a Zod schema.
- Zod schemas for shared domain objects live in `src/lib/schemas/`.

## 2. User Stories

### End Users

|**User Story (As a user, I want to...)**|**Desired Outcome (...so that I can...)**|**Priority**|
|---|---|---|
|...view a dashboard of active news "markets".|...easily browse and select articles to evaluate.|High|
|...read the full article text and view cited back-sources while the primary source is hidden.|...evaluate the content objectively without source bias.|High|
|...stake my credits on "Credible" or "Not Credible".|...participate in the gamified market and test my judgment.|High|
|...discuss the article with others in a threaded comment section.|...share analysis and learn from the community's perspective.|Medium|
|...see the market resolution after the round closes.|...know if I won, see the actual source revealed, and claim my credit payout.|High|
|...view the "Source Visualization" page.|...understand the historical accuracy of the community and the reliability of different news sources.|Medium|
|...filter articles by source, topic/tag, and article length.|...find articles relevant to my interests.|Medium|
|...view my wallet, staking history, and win rate.|...track my performance and educational progress.|Medium|

### Admin

|**User Story (As an admin, I want to...)**|**Desired Outcome (...so that I can...)**|**Priority**|
|---|---|---|
|...upload real and synthetic news articles with their actual sources, tags, and ground-truth credibility.|...populate the market windows with content.|High|
|...start, stop, and edit the duration of each round.|...have full control over market timing and operations.|High|
|...see the current running round with per-article stakes and previous round data.|...monitor market activity in real time.|High|
|...force-settle a closed round immediately (skipping the grace period).|...resolve markets on demand when needed.|Medium|
|...view a high-level dashboard of daily active users and total staking volume.|...monitor overall platform engagement and economic health.|High|
|...track engagement metrics per article (total stakes, comment volume, vote split).|...identify which topics generate the most discourse and activity.|Medium|
|...monitor the community's aggregate accuracy against specific news sources.|...evaluate the platform's educational effectiveness.|High|
|...monitor system health, API response times, and error rates.|...proactively identify and resolve technical issues.|High|

### System

|**User Story (As the system, I want to...)**|**Desired Outcome (...so that I can...)**|**Priority**|
|---|---|---|
|...automatically close rounds when they expire and settle them after a 5-second grace period.|...maintain a seamless, trustless market cycle with no in-flight vote loss.|High|
|...prevent duplicate votes via application-level locking per (user, round).|...ensure fair participation and prevent race conditions.|High|
|...cap individual stakes at 10,000 credits.|...prevent economic manipulation by whales.|Medium|
|...validate parent comments belong to the same article before allowing replies.|...maintain comment thread integrity.|Medium|
|...cap SSE streams at 30 minutes (600 iterations).|...prevent server-side memory leaks from long-lived connections.|Medium|
|...refund all participants when no one stakes on the winning side.|...handle edge cases fairly without credit loss.|High|

## 3. Feature Descriptions

|**Feature Category**|**Feature Name**|**Description**|**Acceptance Criteria**|
|---|---|---|---|
|**Core UI**|**Polymarket-style Dashboard**|The main landing page displaying all active and recently closed article markets.|Shows market status (Open/Closed), countdown timer, total credits staked, and current odds/percentages.|
|**Article Evaluation**|**Blind Article View**|A detailed view of the article. Shows headline, full text, tags, and back-sources, but explicitly hides the publishing source.|Source field is masked. Back-sources are clickable. Comments section is visible at the bottom.|
|**Article Discovery**|**Article Filtering**|Users can filter articles by source name (partial match), topic/tag (exact match), and maximum article length.|`GET /articles?source=&topic=&max_length=` with dynamic SQL and parameterized binding.|
|**Staking Engine**|**Credibility Staking Mechanism**|Users input a credit amount (1–10,000) and select "Credible" or "Not Credible".|User credit balance is deducted immediately. System updates the pool size and odds dynamically. Per-(user, round) locking prevents duplicate votes.|
|**Market Resolution**|**Two-Phase Round Lifecycle**|Automated background task: Phase 1 closes expired open rounds. Phase 2 settles closed rounds after a 5-second grace period.|Payouts are distributed proportionally to the winning pool. If no one staked on the winning side, all participants are refunded. Source and credibility are revealed.|
|**Community**|**Threaded Comments**|A threaded comment section under each article for users to debate credibility.|Users can post, reply (with parent validation), and upvote comments. Live updates via SSE.|
|**Analytics**|**Source Visualization**|A public data visualization dashboard with confusion matrix analysis per source.|Displays TP/FP/TN/FN counts and percentages, public win rate, and source credibility score.|
|**User Accounts**|**Wallet & Profile**|Tracks user's credit balance, staking history, and win rate.|Users receive 100 starting credits. History shows past stakes, resolutions, and net profit/loss.|
|**Admin**|**Round Management**|Admin-protected endpoints to create, force-close, edit duration, and force-settle rounds.|All endpoints require `X-Admin-Key` header. Admins can view current round overview and full round history with vote counts.|
|**Admin Analytics**|**Platform Health Dashboard**|Metrics for daily active users, total staking volume, and average market pool size.|Backed by `mv_daily_activity` materialized view.|
|**Admin Analytics**|**Content Engagement Tracker**|Per-article performance: unique participants, comments, vote split.|Admins can sort by highest engagement or controversy.|
|**Admin Analytics**|**Source Resolution Reporting**|Aggregates community accuracy against specific sources.|Confusion matrix per source via `GET /analytics/sources/{source_url}`.|
|**Observability**|**ClickStack Observability**|Full OpenTelemetry integration: traces (HTTP + ClickHouse queries), structured logs (replacing all print()), and metrics (vote counters, settlement histograms).|OTLP exported directly to ClickHouse Cloud. `InstrumentedClickHouseClient` wraps all DB calls with spans. FastAPI auto-instrumented.|

## 4. Data Schema

See `docs/schema-reference.md` for the complete ClickHouse schema including all tables, engines, partitions, materialized views, and foreign key map.

**Core tables:** `sources`, `articles`, `article_back_sources`, `users`, `credit_transactions`, `rounds`, `votes`, `comments`, `comment_upvotes`

**Analytics tables:** `article_chains`, `vote_logs`, `round_settlements`

**Materialized views:** `mv_round_vote_stats`, `mv_source_activity`, `mv_daily_activity`

**Key domain concepts:**
- **Round**: A configurable voting window tied to one article. States: `open` → `closed` → `settled`. Duration controlled by `ROUND_DURATION_MINUTES` env var (default 180).
- **Vote**: One per user per round. User stakes credits on `credible` or `not_credible`. Max stake: 10,000 credits.
- **Settlement**: Two-phase — close round first (5-second grace period for in-flight votes), then settle. Reveals source, determines winner based on `sources.is_credible`, distributes credits proportionally. Refunds all if no winner.
- **Credit transactions**: Immutable ledger (`credit_transactions`) is the source of truth for balances; `users.credits` is a denormalized cache.

## 5. API Endpoints

### Public Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/articles` | List articles with optional filtering (`?source=&topic=&max_length=`) |
| `GET` | `/articles/{article_id}` | Article details with source, chain, and credibility stats |
| `GET` | `/articles/{article_id}/backsources` | Cited back-sources for an article |
| `GET` | `/articles/{article_id}/comments` | List comments for an article |
| `POST` | `/articles/{article_id}/comments` | Create a comment (with parent validation) |
| `GET` | `/articles/{article_id}/comments/stream` | SSE stream of new comments |
| `POST` | `/rounds` | Create a new round |
| `GET` | `/rounds/active` | Get active round with odds |
| `GET` | `/rounds/{round_id}` | Get round details with odds |
| `POST` | `/rounds/{round_id}/vote` | Place a vote (1–10,000 credits) |
| `GET` | `/rounds/{round_id}/votes` | List all votes in a round |
| `GET` | `/rounds/{round_id}/stream` | SSE stream of live odds updates |
| `POST` | `/settlement/{round_id}` | Manually settle a round |
| `GET` | `/settlement/history` | List all settled rounds |
| `GET` | `/settlement/{round_id}` | Detailed settlement result |
| `GET` | `/analytics/sources/{source_url}` | Source confusion matrix analytics |
| `GET` | `/system/db-check` | ClickHouse health check |

### Auth Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/auth/google` | Google OAuth login |
| `POST` | `/auth/dev-login` | Dev-mode login (no Google required) |
| `GET` | `/users/me` | Current user profile (JWT required) |
| `GET` | `/users/me/stats` | User staking stats (JWT required) |

### Admin Endpoints (require `X-Admin-Key` header)

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/admin/rounds` | Create a new round |
| `POST` | `/admin/rounds/{round_id}/close` | Force-close an open round |
| `PATCH` | `/admin/rounds/{round_id}/duration` | Edit round duration (`new_closes_at` or `extend_minutes`) |
| `GET` | `/admin/rounds/current` | Current round overview with stakes |
| `GET` | `/admin/rounds/history` | All rounds with outcomes and vote counts |
| `POST` | `/admin/rounds/{round_id}/settle` | Force-settle a closed round |

## 6. Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `CLICKHOUSE_HOST` | `localhost` | ClickHouse server host |
| `CLICKHOUSE_PORT` | `443` | ClickHouse server port |
| `CLICKHOUSE_USER` | `default` | ClickHouse username |
| `CLICKHOUSE_PASSWORD` | — | ClickHouse password |
| `CLICKHOUSE_SECURE` | `true` | Use TLS for ClickHouse connection |
| `ROUND_DURATION_MINUTES` | `180` | Default round duration in minutes |
| `ADMIN_API_KEY` | `truthstake-admin-dev-key` | API key for admin endpoints |
| `GOOGLE_CLIENT_ID` | — | Google OAuth client ID |
| `JWT_SECRET` | `truthstake-dev-secret` | Secret for JWT signing |
| `DEFAULT_USER_CREDITS` | `100` | Starting credits for new users |
| `OTEL_SERVICE_NAME` | `truthstake-api` | OpenTelemetry service name |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | — | ClickHouse OTLP endpoint URL |
| `OTEL_LOG_LEVEL` | `INFO` | Log level |

## 7. Success Metrics (KPIs)

|**Metric Category**|**Metric**|**Definition / Target**|
|---|---|---|
|**Engagement**|Average Stakes per User|Target: >5 stakes per active user per week.|
|**Engagement**|Market Participation Rate|Target: >20% of Daily Active Users staking on at least one article per round.|
|**Community**|Comment Density|Target: Average of >10 comments per article market.|
|**Educational**|User Accuracy Improvement|Track the percentage of correct votes over a user's lifetime; target an upward trend (e.g., from 50% to 75% accuracy over 1 month).|
|**Economy**|Credit Velocity|The total volume of credits staked per day to ensure the economy is active and not stagnant.|
