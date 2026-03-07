from __future__ import annotations

from fastapi import APIRouter, Request

from ..schemas import SourceAnalyticsResponse
from ..services import analytics_service

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/sources/{source_url}", response_model=SourceAnalyticsResponse)
async def get_source_analytics(source_url: str, request: Request):
    """Return confusion-matrix metrics and credibility score for a source.

    ``source_url`` is matched against ``sources.domain`` (e.g.
    ``straitstimes.com``, ``fakenewsdaily.example``).
    """
    client = request.app.state.ch_client
    return analytics_service.get_source_analytics(client, source_url)
