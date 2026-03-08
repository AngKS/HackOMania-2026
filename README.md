# TruthStake

**Can you spot fake news when the source is hidden?**

TruthStake is a prediction-market platform where users stake virtual credits on whether a news article is credible — without knowing who published it. Built for [HackOMania 2026](https://hackomania.geekshacking.com/).

---

## The Problem

Misinformation spreads 6x faster than factual news on social media. Most people judge an article's credibility based on **who published it** rather than **what it actually says**. This creates blind trust in familiar brands and instant dismissal of unfamiliar ones — neither of which is critical thinking.

Existing fact-checking tools are passive: they tell you the answer after the fact. There's no incentive to actually **practice** evaluating information yourself.

## Our Solution

TruthStake flips the script by hiding the source and making you put your money where your mouth is.

- **Blind evaluation** — article sources are hidden during voting. You read the content, check the cited back-sources, and decide: credible or not?
- **Stake credits** — back your judgment with virtual credits (1-10,000). If the crowd agrees with ground truth, winners split the losing pool proportionally.
- **3-hour markets** — each article is a timed market window. Once it closes, the source is revealed and payouts are settled automatically.
- **Learn from the crowd** — threaded comments let you discuss and debate with others before committing. See how the community historically performs against each source via confusion matrix analytics.

The result: users develop real media literacy skills through **active practice** and **financial-style consequences**, not passive reading.

## Product Screenshots

### Home Feed

![TruthStake home feed](./assets/home.png)

### Blind Article View

![TruthStake blind article view](./assets/article-detail.png)

### Vote Flow

![TruthStake vote flow confirmation](./assets/vote-flow.png)

### Profile Analytics

![TruthStake profile analytics dashboard](./assets/profile-analytics.png)

## How It Works

```
1. Read article (source hidden)     -->  2. Check back-sources & comments
                                                       |
                                                       v     
4. Round closes, source revealed    <--  3. Stake credits: Credible?    
         |                                           
         v                                           
5. Payouts distributed              -->  6. Source analytics updated
```

- **Round opens** — an article appears with its full text and cited sources, but the publisher identity is masked
- **Users stake** — each user picks "Credible" or "Not Credible" and stakes credits. Live odds update via SSE
- **Round closes** — after the market window expires, a 5-second grace period catches in-flight votes
- **Settlement** — the source is revealed, `is_credible` ground truth determines the winning side, credits are distributed proportionally to the winning pool
- **Analytics** — confusion matrix metrics (TP/FP/TN/FN) track how well the crowd evaluates each source over time

## Key Features

| Feature | Description |
|---|---|
| **Polymarket-style Dashboard** | Browse active and recently closed markets with live odds |
| **Blind Article View** | Full article text + back-sources, source hidden until settlement |
| **Credit Staking** | 1-10,000 credits per vote, proportional payout system |
| **Threaded Comments** | Real-time discussion via SSE with reply threading and upvotes |
| **Source Analytics** | Confusion matrix per publisher — TP, FP, TN, FN counts with win rate |
| **Portfolio Tracker** | Personal P&L, win rate, streak stats, and full bet history |
| **Admin Controls** | Round management, force-settlement, platform health metrics |

## Tech Stack

### Frontend
| Technology | Purpose |
|---|---|
| **Next.js 16** | SSR framework with React 19 |
| **TypeScript** | Strict mode, type-safe throughout |
| **Tailwind CSS + shadcn/ui** | Utility-first styling with accessible components |
| **GSAP** | Animations for staking flows and source network diagrams |
| **Recharts** | Data visualization for analytics and P&L charts |
| **Zod** | Runtime schema validation for API responses |

### Backend
| Technology | Purpose |
|---|---|
| **Python FastAPI** | Async REST API with Pydantic v2 validation |
| **ClickHouse Cloud** | Sole database for both transactional and analytical workloads |
| **SSE (sse-starlette)** | Real-time vote odds and comment streaming |
| **Google OAuth + JWT** | Authentication with frictionless sign-in |
| **OpenTelemetry** | Full observability exported directly to ClickHouse |
| **uv** | Rust-based Python package manager |

### Why ClickHouse as the only database?

We dropped PostgreSQL entirely. ClickHouse handles both OLTP and OLAP workloads using:
- `ReplacingMergeTree` for mutable records (queried with `SELECT ... FINAL`)
- `MergeTree` for append-only logs with TTL-based retention
- `SummingMergeTree` materialized views for real-time aggregation

One database, zero sync complexity, sub-second analytics on voting data.

## Architecture

```
Frontend (Next.js)
    |
    | Axios / SSE
    v
Backend (FastAPI)
    |
    | clickhouse-connect
    v
ClickHouse Cloud
    |-- Transactional tables (sources, articles, users, rounds, votes, comments)
    |-- Analytics tables (vote_logs, round_settlements, article_chains)
    |-- Materialized Views (live vote stats, source leaderboard, daily activity)
    |-- OTLP telemetry (traces, logs, metrics)
```

## Getting Started

### Prerequisites
- Python 3.12+
- Node.js 20+
- [Docker](https://www.docker.com/) (for the OTel Collector)
- [uv](https://docs.astral.sh/uv/) (Python package manager)
- ClickHouse Cloud account (or local ClickHouse instance)

### Backend

```bash
# Install dependencies
uv sync --project backend

# Set up environment variables
cp .env.example .env  # Edit with your credentials (see table below)

# Run the dev server (from project root)
uv run --project backend uvicorn backend.main:app --reload

# Run tests
uv run pytest tests/ -v
```

### Observability (ClickStack)

ClickHouse Cloud requires an OTel Collector as a middle layer to receive telemetry data. Start it before the backend:

```bash
docker run -d \
  -e CLICKHOUSE_ENDPOINT="https://<your-clickhouse-host>:8443" \
  -e CLICKHOUSE_USER="default" \
  -e CLICKHOUSE_PASSWORD="<your-clickhouse-password>" \
  -p 4317:4317 -p 4318:4318 \
  clickhouse/clickstack-otel-collector:latest
```

Then set this in your `.env`:

```
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318
```

The collector receives traces and metrics from the app on `localhost:4318` and forwards them to ClickHouse Cloud. Tables (`otel_traces`, `otel_logs`, `otel_metrics_*`) are auto-created on first data arrival.

> **Note:** Observability is optional. The app runs fine without the collector — OTEL exports will silently fail with no impact on functionality.

### Environment Variables

| Variable | Default | Required | Description |
|---|---|---|---|
| `CLICKHOUSE_HOST` | `localhost` | Yes | ClickHouse Cloud hostname (e.g. `abc123.clickhouse.cloud`) |
| `CLICKHOUSE_PORT` | `443` | Yes | ClickHouse native port (443 for Cloud, 8123 for local) |
| `CLICKHOUSE_USER` | `default` | Yes | ClickHouse username |
| `CLICKHOUSE_PASSWORD` | — | Yes | ClickHouse password |
| `CLICKHOUSE_SECURE` | `true` | No | Use TLS (`true` for Cloud, `false` for local) |
| `GOOGLE_CLIENT_ID` | — | Yes | Google OAuth client ID for user authentication |
| `JWT_SECRET` | `truthstake-dev-secret` | Yes | Secret key for signing JWT tokens (change in production) |
| `ADMIN_API_KEY` | `truthstake-admin-dev-key` | No | API key for admin endpoints (`X-Admin-Key` header) |
| `ROUND_DURATION_MINUTES` | `180` | No | Default market round duration (3 hours) |
| `DEFAULT_USER_CREDITS` | `100` | No | Starting credits for new users |
| `OTEL_SERVICE_NAME` | `truthstake-api` | No | OpenTelemetry service name |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` | No | OTel Collector endpoint (local Docker container, see Observability section above) |
| `OTEL_LOG_LEVEL` | `INFO` | No | Log level for OpenTelemetry |

### Frontend

```bash
cd frontend

# Install dependencies
npm install

# Run the dev server
npm run dev
```

## Project Structure

```
backend/
  clickhouse.py          # DDL for all tables + materialized views
  main.py                # FastAPI app with router registration
  schemas.py             # Pydantic models (strict mode)
  seed.py                # Sample data seeder
  routers/               # API route handlers
    analytics.py         #   Source confusion matrix endpoint
    articles.py          #   Article listing + detail
    comments.py          #   Threaded comments + SSE stream
    votes.py             #   Voting + round management + SSE
    settlement.py        #   Round settlement + payouts
    summary.py           #   Daily/user summaries
  services/              # Business logic layer
    analytics_service.py #   Confusion matrix query
    article_service.py   #   Article queries
    comment_service.py   #   Comment CRUD with JOINs
    source_service.py    #   Back-source resolution
    vote_service.py      #   Vote placement + odds
    settlement_service.py#   Settlement + payout calc
    summary_service.py   #   Aggregated summaries

frontend/
  src/                   # Next.js app directory

docs/
  PRD.md                 # Full product requirements
  schema-reference.md    # Complete database schema reference
  pages-implementation-plan.md  # Frontend page specs

tests/                   # pytest test suite (45 tests passing)
```

## API Highlights

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/articles` | List articles with filtering |
| `GET` | `/articles/{id}/backsources` | Cited sources for an article |
| `POST` | `/rounds/{id}/vote` | Stake credits on credible/not credible |
| `GET` | `/rounds/{id}/stream` | SSE stream of live odds |
| `GET` | `/analytics/sources/{domain}` | Confusion matrix for a source |
| `POST` | `/settlement/{id}` | Settle a round and distribute payouts |

Full API documentation available at `/docs` when the server is running (FastAPI auto-generated Swagger UI).

## Contributors

- [Kah Shin](https://github.com/AngKS)
- [Stefanie](https://github.com/qiaodotzip)
- [Liching](https://github.com/lichingkim)
- [Elicia](https://github.com/eliqiaa)
- [Julius](https://github.com/juliusshiu)

---

Built at **HackOMania 2026**
