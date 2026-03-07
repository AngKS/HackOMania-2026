# Backend Integration Plan — Core User Demo Flow

Reference document extracted from uncommitted integration work on `merged_frontend` branch.
Use this as a guide when re-integrating on `main`.

---

## Overview

Core demo flow: **Login -> Home (articles) -> Article Detail -> Vote -> Results -> Portfolio**

All changes below replace fake/static data imports (`@/lib/data/fake`) with real backend API calls
via Axios + TanStack Query hooks.

---

## 1. New Files to Create

### `frontend/src/lib/auth.ts`
Simple JWT token helper for localStorage:

```ts
const TOKEN_KEY = "truthstake_jwt";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}
```

### `frontend/src/lib/data/article-defaults.ts`
Optional fallback for articles missing `topic`/`image_url` from backend:

```ts
import type { Topic } from "@/lib/schemas";

const ARTICLE_DEFAULTS: Record<string, { topic: Topic; image_url: string | null }> = {};

export function getArticleTopic(articleId: string, backendTopic?: string): Topic {
  if (backendTopic) return backendTopic as Topic;
  return ARTICLE_DEFAULTS[articleId]?.topic ?? "news";
}

export function getArticleImageUrl(articleId: string, backendImageUrl?: string | null): string | null {
  if (backendImageUrl !== undefined && backendImageUrl !== null) return backendImageUrl;
  return ARTICLE_DEFAULTS[articleId]?.image_url ?? null;
}
```

### `backend/routers/sources.py`
New router to expose sources list:

```python
from __future__ import annotations
from fastapi import APIRouter, Request
from ..services import source_service

router = APIRouter(prefix="/sources", tags=["sources"])

@router.get("")
async def list_sources(request: Request):
    client = request.app.state.ch_client
    return source_service.get_all_sources(client)
```

---

## 2. API Layer (`frontend/src/lib/queries/api.ts`)

Replace all fake data with real Axios calls. Key changes:

### Axios Setup
```ts
import axios from "axios";
import { getToken } from "@/lib/auth";

export const http = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000",
  timeout: 10_000,
  headers: { "Content-Type": "application/json" },
});

// Attach JWT token to every request
http.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

### Backend Response Adapters

The backend returns rounds wrapped as `{ round: {...}, odds: {...} }`. Flatten to match frontend `Round` shape:

```ts
function buildTallies(credible_credits: number, not_credible_credits: number) {
  return {
    credible: credible_credits,
    mostly_credible: 0,
    misleading: 0,
    not_credible: not_credible_credits,
    satire: 0,
  };
}

function flattenRound(data: { round: any; odds: any }): Round {
  const r = data.round;
  const credible = data.odds?.credible_credits ?? r.credible_credits ?? 0;
  const notCredible = data.odds?.not_credible_credits ?? r.not_credible_credits ?? 0;
  return {
    round_id: r.round_id,
    article_id: r.article_id,
    opens_at: r.opens_at,
    closes_at: r.closes_at,
    status: r.status,
    result: r.result,
    total_credits_staked: r.total_credits_staked,
    credible_credits: credible,
    not_credible_credits: notCredible,
    tallies: buildTallies(credible, notCredible),
  };
}

function enrichArticle(a: any): Article {
  return {
    ...a,
    topic: a.topic ?? "news",
    image_url: a.image_url ?? null,
    published_date: a.published_date ?? null,
  };
}
```

### API Endpoint Mapping

| Frontend method | Backend endpoint | Notes |
|---|---|---|
| `api.getArticles()` | `GET /articles` | Map through `enrichArticle` |
| `api.getArticle(id)` | `GET /articles/{id}` | Backend returns `{ article, source, chain, credibility }` — extract `.article` |
| `api.getArticleDetails(id)` | `GET /articles/{id}` | Returns full detail object |
| `api.getActiveRounds()` | `GET /rounds/active` | Returns single round — wrap in array, use `flattenRound` |
| `api.getSettledRounds()` | `GET /settlement/history` | Map each to Round shape with `buildTallies` |
| `api.getRound(id)` | `GET /rounds/{id}` | Use `flattenRound` |
| `api.getRoundForArticle(id)` | `GET /articles/{id}/round` | New endpoint (see backend changes below) |
| `api.getSources()` | `GET /sources` | New endpoint |
| `api.getCommentsForArticle(id)` | `GET /articles/{id}/comments` | Direct mapping |
| `api.getUserVote(roundId)` | `GET /rounds/{roundId}/my-vote` | New endpoint, requires auth |
| `api.getCurrentUser()` | `GET /users/me` | Requires auth |
| `api.getTransactions()` | `GET /users/me/transactions` | New endpoint |
| `api.getUserStats()` | `GET /users/me/stats` | Already exists |
| `api.placeVote(data)` | `POST /rounds/{roundId}/vote` | Body: `{ user_id, vote_choice, credits_staked }` |
| `api.postComment(data)` | `POST /articles/{articleId}/comments` | Body: `{ user_id, content, parent_comment_id }` |
| `api.upvoteComment(data)` | `POST /articles/{articleId}/comments/{commentId}/upvote` | New endpoint |
| `api.devLogin(email, name)` | `POST /auth/dev-login` | Body: `{ email, name }` — returns `{ access_token }` |
| `api.googleLogin(credential)` | `POST /auth/google` | Body: `{ credential }` |

---

## 3. TanStack Query Hook Changes

### All staleTime values: `Infinity` -> real durations
- Articles: `30_000` (30s)
- Rounds: `30_000`, active rounds also get `refetchInterval: 30_000`
- Settled rounds: `60_000`
- Sources: `60_000`
- Comments: `30_000`
- User/transactions: `30_000`-`60_000`
- Votes: `30_000`

### Auth-gated queries
User-related queries need `enabled: !!getToken()`:
```ts
// user.ts
export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.user.current,
    queryFn: api.getCurrentUser,
    staleTime: 60_000,
    enabled: !!getToken(),
  });
}

export function useTransactions() {
  return useQuery({
    queryKey: queryKeys.user.transactions,
    queryFn: api.getTransactions,
    staleTime: 30_000,
    enabled: !!getToken(),
  });
}
```

### New hook: `useUserStats`
```ts
export function useUserStats() {
  return useQuery({
    queryKey: queryKeys.user.stats,
    queryFn: api.getUserStats,
    staleTime: 60_000,
    enabled: !!getToken(),
  });
}
```

### New query key
Add to `queryKeys.user`:
```ts
stats: ["user", "stats"] as const,
```

### New export from `index.ts`
```ts
export { useCurrentUser, useTransactions, useUserStats } from "./user";
```

---

## 4. User Context Changes (`frontend/src/lib/user-context.tsx`)

### UserProfile shape — add fields:
```ts
export type UserProfile = {
  isLoggedIn: boolean;
  onboardingComplete: boolean;
  userId: string;       // NEW
  username: string;
  email: string;        // NEW
  language: string;
  topics: string[];
  publishers: string[];
  credits: number;
};
```

### New context methods:
- `loginWithBackend(email?, name?)` — calls `api.devLogin()`, stores JWT via `setToken()`, fetches user profile
- `refreshUser()` — re-fetches user from `GET /users/me` and updates context
- Update `loginAsFakeUser()` to try backend first, fall back to local-only
- `logout()` — calls `clearToken()` + clears localStorage

### Auto-refresh on mount:
If token exists in localStorage on mount, call `api.getCurrentUser()` to restore session.
If token is invalid, call `clearToken()`.

### Remove `FAKE_TEST_USER` constant.

---

## 5. Backend Changes Needed

### `backend/main.py`
- Add CORS middleware (allow `http://localhost:3000`)
- Register `sources` router

```python
from fastapi.middleware.cors import CORSMiddleware
import os

_cors_origins = os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(sources.router)
```

### `backend/routers/articles.py` — New endpoint
```python
@router.get("/{article_id}/round")
async def get_article_round(article_id: UUID, request: Request):
    client = request.app.state.ch_client
    result = article_service.get_round_for_article(client, article_id)
    if result is None:
        raise HTTPException(status_code=404, detail="No round found for article")
    return result
```

### `backend/services/article_service.py` — New function
```python
def get_round_for_article(client: Client, article_id: UUID) -> dict | None:
    result = client.query(
        "SELECT * FROM rounds FINAL "
        "WHERE article_id = {id:UUID} "
        "ORDER BY created_at DESC LIMIT 1",
        parameters={"id": str(article_id)},
    )
    if not result.result_rows:
        return None
    columns = result.column_names
    from ..schemas import Round as RoundModel
    rnd = RoundModel(**dict(zip(columns, result.result_rows[0])))
    from ..services.vote_service import get_round_odds
    odds = get_round_odds(client, rnd.round_id)
    return {"round": rnd.model_dump(mode="json"), "odds": odds}
```

### `backend/routers/comments.py` — New endpoint
```python
@router.post("/articles/{article_id}/comments/{comment_id}/upvote", status_code=200)
async def upvote_comment(
    article_id: UUID, comment_id: UUID, request: Request,
    user_id: UUID = Depends(get_current_user_id),
):
    client = request.app.state.ch_client
    return comment_service.upvote_comment(client, article_id, comment_id, user_id)
```

### `backend/services/comment_service.py` — New function
`upvote_comment(client, article_id, comment_id, user_id)`:
1. Insert into `comment_upvotes` table
2. Fetch current comment upvote count
3. Re-insert comment row with incremented `upvotes` (ClickHouse ReplacingMergeTree pattern)

### `backend/routers/votes.py` — New endpoint
```python
@router.get("/{round_id}/my-vote")
async def get_my_vote(
    round_id: UUID, request: Request,
    user_id: UUID = Depends(get_current_user_id),
):
    client = request.app.state.ch_client
    vote = vote_service.get_user_vote(client, user_id, round_id)
    if vote is None:
        return None
    return vote.model_dump(mode="json")
```

### `backend/routers/users.py` — New endpoint
```python
@router.get("/me/transactions")
async def get_my_transactions(
    request: Request,
    user_id: uuid.UUID = Depends(get_current_user_id),
):
    client = request.app.state.ch_client
    return user_service.get_user_transactions(client, user_id)
```

### `backend/services/user_service.py` — New function
```python
def get_user_transactions(client: Client, user_id: UUID) -> list[dict]:
    result = client.query(
        "SELECT * FROM credit_transactions "
        "WHERE user_id = {id:UUID} ORDER BY created_at DESC",
        parameters={"id": str(user_id)},
    )
    columns = result.column_names
    rows = []
    for row in result.result_rows:
        d = dict(zip(columns, row))
        for k, v in d.items():
            if isinstance(v, UUID): d[k] = str(v)
            elif hasattr(v, "isoformat"): d[k] = v.isoformat()
        rows.append(d)
    return rows
```

### `backend/services/source_service.py` — New function
```python
def get_all_sources(client: Client) -> list[dict]:
    result = client.query("SELECT * FROM sources FINAL ORDER BY name")
    columns = result.column_names
    rows = []
    for row in result.result_rows:
        d = dict(zip(columns, row))
        for k, v in d.items():
            if isinstance(v, uuid.UUID): d[k] = str(v)
            elif hasattr(v, "isoformat"): d[k] = v.isoformat()
        rows.append(d)
    return rows
```

---

## 6. Page-Level Integration Summary

### Login Page (`/login`)
- Replace password-based mock login with `loginWithBackend(email, name)` calls
- Quick-login buttons call `loginWithBackend(account.email, account.username)`
- "Quick Demo Login" button calls `loginAsFakeUser()` (tries backend, falls back to local)
- Add loading/disabled states to buttons
- Remove password field requirement (dev-login is passwordless)
- Redirect to `/` instead of `/onboarding` after login

### Home Page (`/`)
- Replace static `getActiveRounds()`, `getArticle()`, `getRecentComments()` with hooks:
  - `useActiveRounds()`, `useArticles()`, `useCommentsForArticle()`
- Extract `HeroBanner` into sub-component that uses `useArticle(round.article_id)`
- Replace "For You" feed groups with simple "Recent Articles" grid (10 most recent)
- Add loading spinner (`Loader2`) while data fetches
- Remove multi-hero carousel logic (single active round for now)

### Article Detail Page (`/article/[id]`)
- Replace `getArticle()`, `getRoundForArticle()`, `getSource()`, `getCommentsForArticle()` with:
  - `useArticle(id)`, `useRoundForArticle(id)`, `useCommentsForArticle(id)`
- Use `usePostComment()` and `useUpvoteComment()` mutations
- Comment submission sends `{ articleId, userId: user.userId, content }` to backend
- Upvote calls backend in background while updating UI optimistically
- IntersectionObserver threshold changed from `0.5` to `0` for better mobile UX
- Back sources section shows placeholder text until settlement

### Vote Page (`/vote/[id]`)
- Replace `getArticle()`, `getRoundForArticle()` with `useArticle()`, `useRoundForArticle()`
- Use `usePlaceVote()` mutation for real API call:
  ```ts
  placeVoteMutation.mutateAsync({
    roundId: round.round_id,
    userId: user.userId,
    choice,
    creditsStaked: stake,
  })
  ```
- Call `refreshUser()` after successful vote to update credit balance
- Add error state display
- Disable confirm button while mutation is pending

### Results Page (`/results`)
- Remove `getUserVote()` import and user-vs-other split
- Show all settled rounds in one flat list using `SettledRoundCard`
- Remove reveal animation redirect logic (skip for now)
- Keep community vote bar and source reveal

### Portfolio Page (`/portfolio`)
- Replace hardcoded `stats` and `BET_HISTORY` with `useUserStats()` and `useTransactions()`
- Map backend stats: `win_rate`, `total_bets`, `wins`, `losses`, `total_staked`, `total_earned`
- Build P&L chart from `transactions[].balance_after` over time (relative to 1000 starting balance)
- Transaction history replaces bet history — shows `reason`, `amount`, `balance_after`, `created_at`
- Handle negative P&L display (color-coded green/red)
- Add "No transactions yet" empty state

### Results Reveal Page (`/results/reveal`)
- Gutted for now — just redirects to `/results`
- Full GSAP animation can be restored later once core flow works

---

## 7. Key Schema References

### Backend 2-choice model vs Frontend 5-choice display
Backend only supports `credible` | `not_credible` (enum `credibility_vote`).
Frontend UI shows 5 verdict pills but `mostly_credible`, `misleading`, `satire` are always 0.
The `buildTallies()` adapter handles this mapping.

### Round response shape from backend
```json
{
  "round": {
    "round_id": "uuid",
    "article_id": "uuid",
    "opens_at": "iso-datetime",
    "closes_at": "iso-datetime",
    "status": "open|closed|settled",
    "result": "credible|not_credible|null",
    "total_credits_staked": 500,
    "credible_credits": 300,
    "not_credible_credits": 200
  },
  "odds": {
    "credible_credits": 300,
    "not_credible_credits": 200
  }
}
```

### Vote submission body
```json
{
  "user_id": "uuid",
  "vote_choice": "credible|not_credible",
  "credits_staked": 100
}
```

### Comment submission body
```json
{
  "user_id": "uuid",
  "content": "string",
  "parent_comment_id": "uuid|null"
}
```

### Dev login
```json
POST /auth/dev-login
{ "email": "user@example.com", "name": "Display Name" }
-> { "access_token": "jwt-token" }
```

---

## 8. Implementation Order (Recommended)

1. **Auth + CORS** — Create `auth.ts`, add CORS middleware, verify `POST /auth/dev-login` works
2. **API layer** — Rewrite `api.ts` with real endpoints + adapters (`flattenRound`, `enrichArticle`)
3. **Query hooks** — Update staleTime values, add auth-gating, add `useUserStats`
4. **User context** — Add `loginWithBackend`, `refreshUser`, new profile fields
5. **Login page** — Wire up to `loginWithBackend`
6. **Home page** — Replace fake data with hooks, simplify to recent articles
7. **Article detail** — Wire comments + read flow
8. **Vote page** — Wire `placeVote` mutation
9. **Results page** — Wire settled rounds display
10. **Portfolio page** — Wire stats + transactions
11. **Backend new endpoints** — `GET /articles/{id}/round`, `GET /rounds/{id}/my-vote`, `GET /users/me/transactions`, `POST /.../upvote`, `GET /sources`
