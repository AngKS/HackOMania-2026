from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field


# ── Enums ──────────────────────────────────────────────────────────────


class RoundStatus(str, enum.Enum):
    open = "open"
    closed = "closed"
    settled = "settled"


class CredibilityVote(str, enum.Enum):
    credible = "credible"
    not_credible = "not_credible"


class TxReason(str, enum.Enum):
    STAKE = "STAKE"
    WIN = "WIN"
    LOSE = "LOSE"
    REFUND = "REFUND"
    SIGNUP_BONUS = "SIGNUP_BONUS"
    ADMIN_CREDIT = "ADMIN_CREDIT"
    ADMIN_DEBIT = "ADMIN_DEBIT"


# ── Helpers ────────────────────────────────────────────────────────────


def _uuid() -> uuid.UUID:
    return uuid.uuid4()


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ── Models ─────────────────────────────────────────────────────────────


class Source(BaseModel):
    source_id: uuid.UUID = Field(default_factory=_uuid)
    name: str
    domain: str
    logo_url: str | None = None
    is_credible: bool
    community_credibility_pct: float | None = None
    total_rounds: int = 0
    correctly_voted_rounds: int = 0
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class Article(BaseModel):
    article_id: uuid.UUID = Field(default_factory=_uuid)
    headline: str
    article_text: str
    article_url: str | None = None
    source_id: uuid.UUID
    source: str = ""
    tags: list[str] = []
    is_synthetic: bool = False
    tags: list[str] = Field(default_factory=list)
    published_date: datetime | None = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class ArticleBackSource(BaseModel):
    article_id: uuid.UUID
    source_id: uuid.UUID
    citation: str | None = None


class User(BaseModel):
    user_id: uuid.UUID = Field(default_factory=_uuid)
    google_sub: str = ""
    username: str
    email: str
    picture_url: str | None = None
    credits: int = 100
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class GoogleAuthRequest(BaseModel):
    credential: str


class AuthResponse(BaseModel):
    token: str
    user: User


class CreditTransaction(BaseModel):
    tx_id: uuid.UUID = Field(default_factory=_uuid)
    user_id: uuid.UUID
    amount: int
    balance_after: int
    reason: TxReason
    round_id: uuid.UUID | None = None
    created_at: datetime = Field(default_factory=_now)


class Round(BaseModel):
    round_id: uuid.UUID = Field(default_factory=_uuid)
    article_id: uuid.UUID
    opens_at: datetime
    closes_at: datetime
    status: RoundStatus = RoundStatus.open
    result: CredibilityVote | None = None
    total_credits_staked: int = 0
    credible_credits: int = 0
    not_credible_credits: int = 0
    settled_at: datetime | None = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class Vote(BaseModel):
    vote_id: uuid.UUID = Field(default_factory=_uuid)
    round_id: uuid.UUID
    article_id: uuid.UUID
    user_id: uuid.UUID
    vote_choice: CredibilityVote
    credits_staked: int
    payout_received: int | None = None
    is_correct: bool | None = None
    voted_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class Comment(BaseModel):
    comment_id: uuid.UUID = Field(default_factory=_uuid)
    article_id: uuid.UUID
    user_id: uuid.UUID
    parent_comment_id: uuid.UUID | None = None
    content: str
    upvotes: int = 0
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class CommentCreate(BaseModel):
    user_id: uuid.UUID
    content: str = Field(..., min_length=1, max_length=5000)
    parent_comment_id: uuid.UUID | None = None


class CommentUpvote(BaseModel):
    comment_id: uuid.UUID
    user_id: uuid.UUID
    created_at: datetime = Field(default_factory=_now)


# ── Admin models ──────────────────────────────────────────────────────


class AdminUpdateDurationRequest(BaseModel):
    new_closes_at: datetime | None = None
    extend_minutes: int | None = None


class AdminRoundOverview(BaseModel):
    round: Round
    odds: dict
    article_headline: str | None = None
    time_remaining_seconds: float


class AdminRoundHistoryItem(BaseModel):
    round_id: uuid.UUID
    article_id: uuid.UUID
    status: RoundStatus
    result: CredibilityVote | None = None
    total_credits_staked: int = 0
    credible_credits: int = 0
    not_credible_credits: int = 0
    opens_at: datetime
    closes_at: datetime
    settled_at: datetime | None = None
    vote_count: int = 0


# ── Response models ────────────────────────────────────────────────────


class SourceAnalyticsResponse(BaseModel):
    source_url: str
    total_votes: int
    total_articles: int
    credible_articles: int
    tp: int
    fn: int
    tn: int
    fp: int
    tp_percentage: float
    fn_percentage: float
    tn_percentage: float
    fp_percentage: float
    public_win_rate: float
    source_credibility_score: float
