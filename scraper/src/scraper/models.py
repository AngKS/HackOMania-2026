from __future__ import annotations

import uuid
from datetime import datetime, timezone

from pydantic import BaseModel, Field


def _uuid() -> uuid.UUID:
    return uuid.uuid4()


def _now() -> datetime:
    return datetime.now(timezone.utc)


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


class Article(BaseModel):
    article_id: uuid.UUID = Field(default_factory=_uuid)
    headline: str
    article_text: str
    article_url: str | None = None
    source_id: uuid.UUID
    is_synthetic: bool = False
    published_date: datetime | None = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)


class ArticleBackSource(BaseModel):
    article_id: uuid.UUID
    source_id: uuid.UUID
    citation: str | None = None
