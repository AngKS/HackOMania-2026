"""Langfuse observability for bot staking agents — tracing and sessions."""

from __future__ import annotations

import logging
import os
from uuid import UUID

from langfuse import Langfuse

logger = logging.getLogger("truthstake.bots.tracing")

_langfuse: Langfuse | None = None


def get_langfuse() -> Langfuse | None:
    """Return the lazily-initialised Langfuse client, or None if keys are missing."""
    global _langfuse
    if _langfuse is not None:
        return _langfuse

    public_key = os.getenv("LANGFUSE_PUBLIC_KEY", "")
    secret_key = os.getenv("LANGFUSE_SECRET_KEY", "")
    host = os.getenv("LANGFUSE_HOST", "https://cloud.langfuse.com")

    if not public_key or not secret_key:
        logger.warning("Langfuse keys not set — bot tracing disabled")
        return None

    _langfuse = Langfuse(
        public_key=public_key,
        secret_key=secret_key,
        host=host,
    )
    logger.info("Langfuse bot tracing initialised → %s", host)
    return _langfuse


def flush_langfuse() -> None:
    """Flush pending traces. Call on shutdown."""
    if _langfuse is not None:
        _langfuse.flush()


def create_bot_trace(
    bot_name: str,
    round_id: UUID,
    *,
    action: str = "vote",
    metadata: dict | None = None,
):
    """Create a Langfuse trace scoped to a bot + round session.

    Returns the trace object, or None if Langfuse is unavailable.
    """
    lf = get_langfuse()
    if lf is None:
        return None

    try:
        session_id = f"round-{round_id}"
        trace = lf.trace(
            name=f"bot-{action}",
            session_id=session_id,
            user_id=bot_name,
            metadata={
                "round_id": str(round_id),
                "bot_name": bot_name,
                **(metadata or {}),
            },
            tags=["bot-agent", action],
        )
        return trace
    except (AttributeError, Exception) as exc:
        print(f"[BOT TRACING] ⚠️  Langfuse tracing unavailable ({exc}), continuing without traces")
        return None
