import uuid
from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.orm import relationship

from .database import Base


def _utcnow():
    return datetime.now(timezone.utc)


# ── Sources ────────────────────────────────────────────────────────────

class Source(Base):
    __tablename__ = "sources"

    source_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    domain = Column(String(255), nullable=False, unique=True)
    logo_url = Column(Text, nullable=True)
    is_credible = Column(Boolean, nullable=False)
    community_credibility_pct = Column(Float, nullable=True)
    total_rounds = Column(Integer, nullable=False, default=0)
    correctly_voted_rounds = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    articles = relationship("Article", back_populates="source")


# ── Articles ───────────────────────────────────────────────────────────

class Article(Base):
    __tablename__ = "articles"

    article_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    headline = Column(Text, nullable=False)
    article_text = Column(Text, nullable=False)
    article_url = Column(Text, nullable=True)
    source_id = Column(Uuid, ForeignKey("sources.source_id"), nullable=False)
    is_synthetic = Column(Boolean, nullable=False, default=False)
    published_date = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    source = relationship("Source", back_populates="articles")
    rounds = relationship("Round", back_populates="article")
    comments = relationship("Comment", back_populates="article")


# ── Article Back Sources ───────────────────────────────────────────────

class ArticleBackSource(Base):
    __tablename__ = "article_back_sources"

    article_id = Column(Uuid, ForeignKey("articles.article_id"), primary_key=True)
    source_id = Column(Uuid, ForeignKey("sources.source_id"), primary_key=True)
    citation = Column(Text, nullable=True)


# ── Users ──────────────────────────────────────────────────────────────

class User(Base):
    __tablename__ = "users"

    user_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    username = Column(String(64), nullable=False, unique=True)
    email = Column(String(255), nullable=False, unique=True)
    credits = Column(Integer, nullable=False, default=100)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    votes = relationship("Vote", back_populates="user")
    comments = relationship("Comment", back_populates="user")
    credit_transactions = relationship("CreditTransaction", back_populates="user")


# ── Credit Transactions ───────────────────────────────────────────────

class CreditTransaction(Base):
    __tablename__ = "credit_transactions"

    tx_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    user_id = Column(Uuid, ForeignKey("users.user_id"), nullable=False)
    amount = Column(Integer, nullable=False)
    balance_after = Column(Integer, nullable=False)
    reason = Column(String(20), nullable=False)
    round_id = Column(Uuid, ForeignKey("rounds.round_id"), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    user = relationship("User", back_populates="credit_transactions")
    round = relationship("Round", back_populates="credit_transactions")


# ── Rounds ─────────────────────────────────────────────────────────────

class Round(Base):
    __tablename__ = "rounds"

    round_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    article_id = Column(Uuid, ForeignKey("articles.article_id"), nullable=False)
    opens_at = Column(DateTime(timezone=True), nullable=False)
    closes_at = Column(DateTime(timezone=True), nullable=False)
    status = Column(String(10), nullable=False, default="open")
    result = Column(String(15), nullable=True)
    total_credits_staked = Column(Integer, nullable=False, default=0)
    credible_credits = Column(Integer, nullable=False, default=0)
    not_credible_credits = Column(Integer, nullable=False, default=0)
    settled_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    article = relationship("Article", back_populates="rounds")
    votes = relationship("Vote", back_populates="round")
    credit_transactions = relationship("CreditTransaction", back_populates="round")


# ── Votes ──────────────────────────────────────────────────────────────

class Vote(Base):
    __tablename__ = "votes"
    __table_args__ = (UniqueConstraint("user_id", "round_id"),)

    vote_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    round_id = Column(Uuid, ForeignKey("rounds.round_id"), nullable=False)
    article_id = Column(Uuid, ForeignKey("articles.article_id"), nullable=False)
    user_id = Column(Uuid, ForeignKey("users.user_id"), nullable=False)
    vote_choice = Column(String(15), nullable=False)
    credits_staked = Column(Integer, nullable=False)
    payout_received = Column(Integer, nullable=True)
    is_correct = Column(Boolean, nullable=True)
    voted_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)

    round = relationship("Round", back_populates="votes")
    user = relationship("User", back_populates="votes")


# ── Comments ───────────────────────────────────────────────────────────

class Comment(Base):
    __tablename__ = "comments"

    comment_id = Column(Uuid, primary_key=True, default=uuid.uuid4)
    article_id = Column(Uuid, ForeignKey("articles.article_id"), nullable=False)
    user_id = Column(Uuid, ForeignKey("users.user_id"), nullable=False)
    parent_comment_id = Column(Uuid, ForeignKey("comments.comment_id"), nullable=True)
    content = Column(Text, nullable=False)
    upvotes = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)

    article = relationship("Article", back_populates="comments")
    user = relationship("User", back_populates="comments")
    parent = relationship("Comment", back_populates="replies", remote_side=[comment_id])
    replies = relationship("Comment", back_populates="parent")


# ── Comment Upvotes ────────────────────────────────────────────────────

class CommentUpvote(Base):
    __tablename__ = "comment_upvotes"

    comment_id = Column(Uuid, ForeignKey("comments.comment_id"), primary_key=True)
    user_id = Column(Uuid, ForeignKey("users.user_id"), primary_key=True)
    created_at = Column(DateTime(timezone=True), nullable=False, default=_utcnow)
