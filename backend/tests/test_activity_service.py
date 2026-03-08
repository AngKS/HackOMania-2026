from __future__ import annotations

from datetime import datetime, timezone

import pytest

from backend.services import activity_service
from .conftest import MockQueryResult


@pytest.mark.asyncio
async def test_stream_global_activity_normalizes_naive_clickhouse_timestamps(
    mock_ch_client,
    monkeypatch: pytest.MonkeyPatch,
):
    vote_ts = datetime(2026, 3, 8, 12, 1, 0)
    comment_ts = datetime(2026, 3, 8, 12, 2, 0, tzinfo=timezone.utc)

    mock_ch_client.query.side_effect = [
        MockQueryResult(
            result_rows=[
                [
                    "vote-1",
                    "article-1",
                    "round-1",
                    "user-1",
                    "alice",
                    None,
                    "credible",
                    25,
                    vote_ts,
                ]
            ]
        ),
        MockQueryResult(
            result_rows=[
                [
                    "comment-1",
                    "article-1",
                    "user-2",
                    "bob",
                    None,
                    "Interesting take",
                    comment_ts,
                ]
            ]
        ),
    ]

    async def _no_sleep(_: int) -> None:
        return None

    monkeypatch.setattr(activity_service.asyncio, "sleep", _no_sleep)

    stream = activity_service.stream_global_activity(mock_ch_client, interval=0)
    first_event = await anext(stream)
    second_event = await anext(stream)

    assert '"voted_at": "2026-03-08T12:01:00+00:00"' in first_event["data"]
    assert '"created_at": "2026-03-08T12:02:00+00:00"' in second_event["data"]


def test_ensure_utc_converts_aware_datetimes_to_utc():
    ts = datetime.fromisoformat("2026-03-08T20:00:00+08:00")

    normalized = activity_service._ensure_utc(ts)

    assert normalized == datetime(2026, 3, 8, 12, 0, 0, tzinfo=timezone.utc)
