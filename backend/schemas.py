from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field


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


class RoundInsightStatus(str, enum.Enum):
    ready = "ready"
    unavailable = "unavailable"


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
    tags: list[str] = Field(default_factory=list)
    is_synthetic: bool = False
    published_date: datetime | None = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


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


# ── Admin models ──────────────────────────────────────────────────────


class CreateRoundBody(BaseModel):
    article_id: uuid.UUID


class AdminUpdateDurationRequest(BaseModel):
    new_closes_at: datetime | None = None
    extend_minutes: int | None = None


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


class RoundInsightSignalCard(BaseModel):
    model_config = ConfigDict(strict=True)

    label: Annotated[str, Field(min_length=1, max_length=60)]
    observation: Annotated[str, Field(min_length=1, max_length=280)]
    takeaway: Annotated[str, Field(min_length=1, max_length=220)]


class RoundInsightContent(BaseModel):
    model_config = ConfigDict(strict=True)

    snippet: Annotated[str, Field(min_length=1, max_length=420)]
    majority_explanation: Annotated[str, Field(min_length=1, max_length=1200)]
    outcome_explanation: Annotated[str, Field(min_length=1, max_length=1200)]
    look_out_for: Annotated[
        list[Annotated[str, Field(min_length=1, max_length=180)]],
        Field(min_length=1, max_length=3),
    ]
    signal_cards: Annotated[
        list[RoundInsightSignalCard],
        Field(min_length=1, max_length=3),
    ]


class RoundInsightResponse(BaseModel):
    model_config = ConfigDict(strict=True)

    status: RoundInsightStatus
    majority_side: CredibilityVote | None = None
    snippet: str | None = None
    majority_explanation: str | None = None
    outcome_explanation: str | None = None
    look_out_for: list[str] = Field(default_factory=list, max_length=3)
    signal_cards: list[RoundInsightSignalCard] = Field(default_factory=list, max_length=3)
