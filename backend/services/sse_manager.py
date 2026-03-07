from __future__ import annotations

import asyncio
from collections import defaultdict
from contextlib import asynccontextmanager
from collections.abc import AsyncGenerator


class SSEManager:
    """Lightweight in-memory pub/sub using per-client ``asyncio.Queue`` instances.

    Each ``article_id`` has its own channel (a set of queues).  When a comment
    is published to a channel the data is placed into every subscriber's queue.
    Subscribers yield from their queue inside an SSE event generator.

    Usage in the SSE endpoint::

        async with manager.subscribe(article_id) as queue:
            while True:
                data = await asyncio.wait_for(queue.get(), timeout=30)
                yield {"event": "comment", "data": json.dumps(data)}
    """

    def __init__(self) -> None:
        self._channels: dict[str, set[asyncio.Queue]] = defaultdict(set)

    @asynccontextmanager
    async def subscribe(self, article_id: str) -> AsyncGenerator[asyncio.Queue]:
        """Subscribe to comment events for a specific article.

        The returned queue receives every comment published while this context
        is active.  Cleanup is automatic — the queue is removed from the
        channel when the ``async with`` block exits (including on client
        disconnect, where ``sse_starlette`` cancels the generator task).
        """
        queue: asyncio.Queue = asyncio.Queue()
        self._channels[article_id].add(queue)
        try:
            yield queue
        finally:
            self._channels[article_id].discard(queue)
            if not self._channels[article_id]:
                del self._channels[article_id]

    async def publish(self, article_id: str, data: dict) -> None:
        """Broadcast *data* to every subscriber watching *article_id*."""
        # Iterate over a snapshot so that a concurrent unsubscribe during
        # iteration doesn't raise RuntimeError.
        for queue in set(self._channels.get(article_id, ())):
            queue.put_nowait(data)


# Module-level singleton — shared across the entire worker process.
manager = SSEManager()
