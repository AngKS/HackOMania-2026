from __future__ import annotations

import random
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from ..dependencies import require_admin
from ..schemas import AdminUpdateDurationRequest
from ..services import admin_service, article_service, settlement_service, vote_service

router = APIRouter(
    prefix="/admin",
    tags=["admin"],
    dependencies=[Depends(require_admin)],
)


class CreateRoundBody(BaseModel):
    article_id: UUID


class BatchCreateRoundsBody(BaseModel):
    count: int = Field(default=30, gt=0, le=200)
    duration_minutes: int = Field(default=180, gt=0, le=1440)


@router.post("/rounds")
async def admin_create_round(body: CreateRoundBody, request: Request):
    """Create a new round for a specific article (admin-protected)."""
    client = request.app.state.ch_client
    try:
        return vote_service.create_round(client, body.article_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/rounds/batch")
async def admin_batch_create_rounds(body: BatchCreateRoundsBody, request: Request):
    """Open a staking window: pick `count` random articles and create rounds for each."""
    client = request.app.state.ch_client

    # Get all articles
    all_articles = article_service.get_all_articles(client)
    if not all_articles:
        raise HTTPException(status_code=400, detail="No articles available")

    # Get currently open round article IDs to avoid duplicates
    active_rounds = vote_service.get_active_rounds(client)
    active_article_ids = {r.article_id for r in active_rounds}

    # Filter to articles without an active round
    eligible = [a for a in all_articles if a.article_id not in active_article_ids]
    if not eligible:
        raise HTTPException(status_code=400, detail="All articles already have active rounds")

    # Pick random subset
    pick_count = min(body.count, len(eligible))
    selected = random.sample(eligible, pick_count)

    created = []
    errors = []
    for article in selected:
        try:
            result = vote_service.create_round(
                client, article.article_id, duration_minutes=body.duration_minutes,
            )
            created.append(result)
        except ValueError as e:
            errors.append({"article_id": str(article.article_id), "error": str(e)})

    return {
        "created_count": len(created),
        "requested_count": body.count,
        "eligible_articles": len(eligible),
        "duration_minutes": body.duration_minutes,
        "rounds": created,
        "errors": errors,
    }


@router.post("/rounds/{round_id}/close")
async def admin_force_close(round_id: UUID, request: Request):
    """Force-close an open round immediately."""
    client = request.app.state.ch_client
    try:
        return admin_service.force_close_round(client, round_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.patch("/rounds/{round_id}/duration")
async def admin_update_duration(
    round_id: UUID, body: AdminUpdateDurationRequest, request: Request,
):
    """Extend or shorten an open round's duration."""
    client = request.app.state.ch_client
    if body.new_closes_at is None and body.extend_minutes is None:
        raise HTTPException(
            status_code=400,
            detail="Provide new_closes_at or extend_minutes",
        )
    try:
        return admin_service.update_round_duration(
            client, round_id,
            new_closes_at=body.new_closes_at,
            extend_minutes=body.extend_minutes,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/rounds/current")
async def admin_current_rounds(request: Request):
    """Get all active rounds with stakes overview."""
    from datetime import datetime, timezone

    client = request.app.state.ch_client
    active = vote_service.get_active_rounds(client)
    if not active:
        raise HTTPException(status_code=404, detail="No active rounds")

    # Batch-fetch all headlines in one query
    article_ids = [r.article_id for r in active]
    id_list = ", ".join(f"'{aid}'" for aid in article_ids)
    headline_result = client.query(
        f"SELECT article_id, headline FROM articles FINAL WHERE article_id IN ({id_list})"
    )
    headlines = {str(row[0]): row[1] for row in headline_result.result_rows}

    # Batch-fetch all vote stats in one query
    round_ids = [r.round_id for r in active]
    rid_list = ", ".join(f"'{rid}'" for rid in round_ids)
    stats_result = client.query(
        f"SELECT round_id, vote_choice, sum(total_votes), sum(total_credits) "
        f"FROM mv_round_vote_stats_store "
        f"WHERE round_id IN ({rid_list}) "
        f"GROUP BY round_id, vote_choice"
    )
    # Build odds map per round
    odds_map: dict[str, dict] = {}
    for row in stats_result.result_rows:
        rid = str(row[0])
        if rid not in odds_map:
            odds_map[rid] = {
                "credible_votes": 0, "not_credible_votes": 0,
                "credible_credits": 0, "not_credible_credits": 0,
                "total_credits": 0, "total_votes": 0,
                "credible_pct": 50.0, "not_credible_pct": 50.0,
            }
        entry = odds_map[rid]
        if row[1] == "credible":
            entry["credible_votes"] = int(row[2])
            entry["credible_credits"] = int(row[3])
        elif row[1] == "not_credible":
            entry["not_credible_votes"] = int(row[2])
            entry["not_credible_credits"] = int(row[3])

    # Compute totals and percentages
    for entry in odds_map.values():
        entry["total_credits"] = entry["credible_credits"] + entry["not_credible_credits"]
        entry["total_votes"] = entry["credible_votes"] + entry["not_credible_votes"]
        if entry["total_credits"] > 0:
            entry["credible_pct"] = round(entry["credible_credits"] / entry["total_credits"] * 100, 1)
            entry["not_credible_pct"] = round(100 - entry["credible_pct"], 1)

    empty_odds = {
        "credible_votes": 0, "not_credible_votes": 0,
        "credible_credits": 0, "not_credible_credits": 0,
        "total_credits": 0, "total_votes": 0,
        "credible_pct": 50.0, "not_credible_pct": 50.0,
    }

    now = datetime.now(timezone.utc)
    results = []
    for rnd in active:
        remaining = (rnd.closes_at - now).total_seconds()
        results.append({
            "round": rnd.model_dump(mode="json"),
            "odds": odds_map.get(str(rnd.round_id), empty_odds),
            "article_headline": headlines.get(str(rnd.article_id)),
            "time_remaining_seconds": max(remaining, 0),
        })
    return {"active_count": len(results), "rounds": results}


@router.get("/rounds/history")
async def admin_round_history(
    request: Request,
    limit: int = Query(50, gt=0, le=200),
    offset: int = Query(0, ge=0),
):
    """List all rounds with outcomes and vote counts."""
    client = request.app.state.ch_client
    return admin_service.get_all_rounds(client, limit=limit, offset=offset)


@router.post("/rounds/{round_id}/settle")
async def admin_force_settle(round_id: UUID, request: Request):
    """Force-settle a closed round immediately (skip grace period)."""
    client = request.app.state.ch_client
    try:
        return settlement_service.settle_round(client, round_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/rounds/close-all")
async def admin_close_all(request: Request):
    """Force-close all open rounds."""
    client = request.app.state.ch_client
    active = vote_service.get_active_rounds(client)
    closed = []
    errors = []
    for rnd in active:
        try:
            admin_service.force_close_round(client, rnd.round_id)
            closed.append(str(rnd.round_id))
        except ValueError as e:
            errors.append({"round_id": str(rnd.round_id), "error": str(e)})
    return {"closed_count": len(closed), "closed": closed, "errors": errors}


@router.post("/rounds/settle-all")
async def admin_settle_all(request: Request):
    """Force-settle all closed (but unsettled) rounds."""
    client = request.app.state.ch_client
    result = client.query(
        "SELECT * FROM rounds FINAL WHERE status = 'closed' ORDER BY closes_at DESC"
    )
    if not result.result_rows:
        return {"settled_count": 0, "settled": [], "errors": []}

    from ..schemas import Round
    columns = result.column_names
    closed_rounds = [Round(**dict(zip(columns, row))) for row in result.result_rows]

    settled = []
    errors = []
    for rnd in closed_rounds:
        try:
            settlement_service.settle_round(client, rnd.round_id)
            settled.append(str(rnd.round_id))
        except ValueError as e:
            errors.append({"round_id": str(rnd.round_id), "error": str(e)})
    return {"settled_count": len(settled), "settled": settled, "errors": errors}
