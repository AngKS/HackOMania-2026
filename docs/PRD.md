
# Product Requirements Document (PRD): TruthStake (Educational News Credibility Platform)

## 1. Project Overview & Desired Outcomes

**Project Description:**

An educational community platform featuring a prediction-market (Polymarket-style) interface where users stake credits on the credibility of news headlines and articles. The platform aims to educate users on media literacy and discerning between real and synthetic/fake news through gamified financial mechanics (staking credits) and community discourse.

**Desired Outcomes:**

- **Educational Impact:** Improve users' ability to identify credible news sources and evaluate back-sources.
    
- **High Engagement:** Drive continuous participation through 3-hour market cycles and gamified credit systems.
    
- **Community Building:** Foster healthy, analytical discourse via article-specific comment sections.
    
- **Source Transparency:** Provide an ongoing public visualization of news source reliability based on community voting vs. actual credibility.
    

## Technology Stack

|**Component**|**Technology**|**Purpose & Implementation in TruthStake**|
|---|---|---|
|**Core Framework**|**Next.js**|Provides Server-Side Rendering (SSR) for fast initial load times and strong SEO for the public-facing pages (like the educational dashboard and source visualization).|
|**Routing**|**TanStack Router**|Manages type-safe routing across the application, ensuring seamless navigation between active markets, blind article views, and user profiles.|
|**UI Components & Styling**|**shadcn/ui + Tailwind CSS**|Enables rapid development of a clean, highly customizable, and responsive Polymarket-style interface. Tailwind handles utility-first styling, while shadcn provides accessible base components.|
|**Animations**|**GSAP (GreenSock)**|Powers complex, high-performance animations for the gamified staking interactions (e.g., credit deduction sequences, dynamic progress bars for the 3-hour market windows, and payout celebrations).|
|**Form Management**|**TanStack Form**|Handles robust, type-safe form state management and validation for user inputs, specifically for the staking interface and comment submissions.|
|**API Client**|**Axios**|Manages asynchronous HTTP requests to the FastAPI backend to fetch market data, submit stakes, and post community comments.|
|**Authentication**|**Google Login (OAuth)**|Provides a frictionless, secure single sign-on (SSO) experience, lowering the barrier to entry for new users joining the community.|

## Backend Architecture

|**Component**|**Technology**|**Purpose & Implementation in TruthStake**|
|---|---|---|
|**Core Framework**|**Python FastAPI**|Delivers a high-performance, asynchronous REST API to handle rapid market requests, automated 3-hour window closures, and real-time staking calculations.|
|**Data Validation**|**Pydantic**|Works directly with FastAPI to enforce strict data validation and serialization (e.g., ensuring a user cannot stake a negative credit amount or submit an invalid vote type).|
|**Authentication Middleware**|**OAuth2 / JWT**|Secures API endpoints, ensuring that only authenticated users (via Google Login tokens) can place stakes or post comments.|

## Database & infrastructure

|**Component**|**Technology**|**Purpose & Implementation in TruthStake**|
|---|---|---|
|**Transactional Database (OLTP)**|**PostgreSQL**|Acts as the primary source of truth for all transactional data. Handles user profiles, credit balances, active markets, individual stakes, and relational comment threads.|
|**Analytical Database (OLAP)**|**ClickHouse**|Optimized for heavy read operations. Syncs data from PostgreSQL to instantly calculate and serve the high-volume metrics required for the real-time "Source Visualization" data dashboards.|

## Developer Tooling

### Backend (Python)

|**Tool**|**Technology**|**Purpose & Usage in TruthStake**|
|---|---|---|
|**Package & Environment Manager**|**uv**|Replaces pip/venv/poetry with a single, Rust-based tool. Used for creating virtual environments (`uv venv`), installing dependencies (`uv pip install`), and running scripts. Lock file (`uv.lock`) is committed to guarantee reproducible builds across all environments.|
|**Type Checking**|**pyright (strict mode)**|Runs in strict mode via `pyrightconfig.json` (`"typeCheckingMode": "strict"`). Enforces exhaustive type annotations, catches `None`-safety issues, and validates Pydantic model usage at static analysis time — before code ever runs.|
|**Runtime Validation**|**Pydantic v2**|All request bodies, response models, and internal data structures are typed Pydantic `BaseModel` subclasses. `model_validator` and `field_validator` decorators enforce domain rules (e.g., `stake_amount > 0`, valid `vote` enum values). FastAPI auto-generates OpenAPI docs from these models.|
|**Linting & Formatting**|**Ruff**|Single tool replacing flake8, isort, and black. Configured in `pyproject.toml` to enforce import ordering, remove unused variables, and format code consistently. Run as a pre-commit hook and in CI.|

**Key conventions:**
- All FastAPI route handlers must have fully annotated parameters and return types.
- `Optional[T]` is forbidden — use `T | None` (Python 3.10+ union syntax) with explicit `None` checks.
- Pydantic models live in a dedicated `app/schemas/` directory, separate from ORM models.
- `uv run pytest` is the standard command for running the test suite inside the managed environment.

### Frontend (TypeScript / Next.js)

|**Tool**|**Technology**|**Purpose & Usage in TruthStake**|
|---|---|---|
|**Language**|**TypeScript (strict)**|`tsconfig.json` has `"strict": true`, enabling `strictNullChecks`, `noImplicitAny`, and `strictFunctionTypes`. All component props, API response shapes, and route params must be explicitly typed.|
|**Runtime Schema Validation**|**Zod**|Used to validate all data crossing trust boundaries: API responses parsed via Axios interceptors, form inputs via TanStack Form's `zodValidator` adapter, and URL search params via TanStack Router's schema validation. Zod schemas are the single source of truth for shared types — inferred with `z.infer<typeof Schema>`.|
|**Type Sharing**|**Zod-inferred types**|Backend OpenAPI spec (auto-generated by FastAPI/Pydantic) is used to generate or manually mirror Zod schemas on the frontend, ensuring the frontend and backend contract stay in sync.|
|**Linting & Formatting**|**ESLint + Prettier**|ESLint configured with `@typescript-eslint/recommended-type-checked` rules for type-aware linting. Prettier enforces consistent formatting. Both run on pre-commit via `lint-staged`.|

**Key conventions:**
- `unknown` is preferred over `any` for unvalidated external data; `any` requires an explicit suppression comment explaining why.
- API response types are never cast — they are always parsed through a Zod schema, which throws on unexpected shapes.
- Zod schemas for shared domain objects (e.g., `VoteSchema`, `RoundSchema`) live in `src/lib/schemas/` and are imported by both form validators and API parsing utilities.
- `next/navigation` typed params are validated with Zod before use in server components.

## 2. User Stories

|**User Type**|**User Story (As a..., I want to...)**|**Desired Outcome (...so that I can...)**|**Priority**|
|---|---|---|---|
|**User**|...view a dashboard of active news "markets".|...easily browse and select articles to evaluate.|High|
|**User**|...read the full article text and view cited back-sources while the primary source is hidden.|...evaluate the content objectively without source bias.|High|
|**User**|...stake my credits on "Credible" or "Not Credible".|...participate in the gamified market and test my judgment.|High|
|**User**|...discuss the article with others in a comment section.|...share analysis and learn from the community's perspective.|Medium|
|**User**|...see the market resolution after the 3-hour window closes.|...know if I won, see the actual source revealed, and claim my credit payout.|High|
|**User**|...view the "Source Visualization" page.|...understand the historical accuracy of the community and the reliability of different news sources.|Medium|
|**Admin**|...upload real and synthetic news articles with their actual sources and ground-truth credibility.|...populate the market windows with content.|High|
|**System**|...automatically close markets every 3 hours, reveal sources, and disburse credits proportionally to the winning side.|...maintain a seamless, trustless, and engaging market cycle.|High|

|**User Type**|**User Story (As a..., I want to...)**|**Desired Outcome (...so that I can...)**|**Priority**|
|---|---|---|---|
|**Admin**|...view a high-level dashboard of daily active users and total staking volume.|...monitor overall platform engagement, economic health, and user retention.|High|
|**Admin**|...track engagement metrics per article (e.g., total stakes, comment volume).|...identify which topics or types of headlines generate the most educational discourse and market activity.|Medium|
|**Admin**|...monitor the community's aggregate accuracy against specific news sources over time.|...evaluate the platform's educational effectiveness and adjust the difficulty of uploaded articles if necessary.|High|
|**Admin**|...monitor system health, API response times, and error rates (observability).|...proactively identify and resolve technical issues before they impact the 3-hour market resolution cycles.|High|

## 3. Feature Descriptions

|**Feature Category**|**Feature Name**|**Description**|**Acceptance Criteria**|
|---|---|---|---|
|**Core UI**|**Polymarket-style Dashboard**|The main landing page displaying all active and recently closed article markets.|Shows market status (Open/Closed), countdown timer (3h window), total credits staked, and current odds/percentages.|
|**Article Evaluation**|**Blind Article View**|A detailed view of the article. Shows headline, full text, and back-sources, but explicitly hides the publishing source.|Source field is masked. Back-sources are clickable. Comments section is visible at the bottom.|
|**Staking Engine**|**Credibility Staking Mechanism**|Users input a credit amount and select "Credible" or "Not Credible".|User credit balance is deducted immediately upon staking. System updates the pool size and odds dynamically.|
|**Market Resolution**|**3-Hour Cycle & Payouts**|An automated script that closes the market, reveals the source, and calculates payouts based on proportional staking.|Payouts are distributed to the winning pool based on the ratio of stakes. The actual source and true credibility status are published to the article page.|
|**Community**|**Article Discussion Board**|A threaded comment section under each article for users to debate credibility.|Users can post, reply, and upvote comments. Comments are timestamped.|
|**Analytics**|**Source Visualization Page**|A public data visualization dashboard charting news sources against community voting accuracy.|Displays a list/chart of sources, showing what % of articles from that source the community correctly identified vs. the preset truth list.|
|**User Accounts**|**Wallet & Profile**|Tracks user's credit balance, staking history, win rate, and educational progress.|Users receive an initial credit drop. History shows past stakes, resolutions, and net profit/loss.|

|**Feature Category**|**Feature Name**|**Description**|**Acceptance Criteria**|
|---|---|---|---|
|**Admin Analytics**|**Platform Health Dashboard**|An internal dashboard visualizing key performance indicators (KPIs) like Daily Active Users (DAU), total credits staked per day, and average market pool size.|Displays time-series charts for user activity and credit velocity, filterable by date range.|
|**Admin Analytics**|**Content Engagement Tracker**|A granular view of individual article performance, showing the number of unique participants, total comments, and the final split of Credible vs. Not Credible votes.|Admins can sort articles by highest engagement, highest controversy (closest 50/50 split), and most commented.|
|**Admin Analytics**|**Source Resolution Reporting**|Internal reporting that aggregates how often the community correctly identifies the true credibility of specific sources compared to the preset truth list.|Displays a success rate percentage for the community segmented by individual news sources.|
|**Observability**|**System Monitoring & Logging**|Integration with a logging/monitoring service (e.g., Sentry, Datadog, or basic FastAPI/ClickHouse logs) to track API errors, database query times, and market closure script successes.|Admins receive automated alerts if the 3-hour automated market resolution script fails or if error rates spike.|

## 4. Inferred Data Schema

_Since the schema was not attached, here is a proposed relational structure to support the PRD._

|**Table/Entity**|**Key Columns / Attributes**|**Relationships**|
|---|---|---|
|**Users**|`user_id` (PK), `username`, `email`, `credit_balance`, `created_at`|1:N with `Stakes`, 1:N with `Comments`|
|**Articles**|`article_id` (PK), `headline`, `content`, `true_source`, `is_credible` (Boolean), `back_sources` (JSON/Array), `created_at`|1:1 with `Markets`, 1:N with `Comments`|
|**Markets**|`market_id` (PK), `article_id` (FK), `start_time`, `end_time` (3h limit), `status` (Open/Closed/Resolved), `total_credible_pool`, `total_not_credible_pool`|1:N with `Stakes`|
|**Stakes**|`stake_id` (PK), `market_id` (FK), `user_id` (FK), `vote` (Credible/Not), `amount`, `payout_received`, `timestamp`|N:1 with `Users`, N:1 with `Markets`|
|**Comments**|`comment_id` (PK), `article_id` (FK), `user_id` (FK), `comment_text`, `timestamp`, `parent_comment_id` (for threads)|N:1 with `Articles`, N:1 with `Users`|
|**Sources (Truth List)**|`source_id` (PK), `source_name`, `preset_credibility_status` (Credible/Not), `total_articles_featured`, `community_correct_votes`|Used for the Source Visualization Page|

## 5. Success Metrics (KPIs)

|**Metric Category**|**Metric**|**Definition / Target**|
|---|---|---|
|**Engagement**|Average Stakes per User|Target: >5 stakes per active user per week.|
|**Engagement**|Market Participation Rate|Target: >20% of Daily Active Users staking on at least one article per 3-hour window.|
|**Community**|Comment Density|Target: Average of >10 comments per article market.|
|**Educational**|User Accuracy Improvement|Track the percentage of correct votes over a user's lifetime; target an upward trend (e.g., from 50% to 75% accuracy over 1 month).|
|**Economy**|Credit Velocity|The total volume of credits staked per day to ensure the economy is active and not stagnant.|