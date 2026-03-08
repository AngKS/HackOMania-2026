from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sse_starlette.sse import EventSourceResponse

from ..dependencies import get_current_user_id, get_current_user_id_optional
from ..schemas import CredibilityVote
from ..services import actor_service, vote_service

router = APIRouter(prefix="/rounds", tags=["rounds"])


MAX_CREDITS_STAKED = 10_000


class PlaceVoteBody(BaseModel):
    user_id: UUID | None = None
    vote_choice: CredibilityVote
    credits_staked: int = Field(gt=0, le=MAX_CREDITS_STAKED)


@router.get("/active")
async def get_active_rounds(request: Request):
    client = request.app.state.ch_client
    rounds = vote_service.get_active_rounds(client)
    if not rounds:
        return []
    result = []
    for rnd in rounds:
        odds = vote_service.get_round_odds(client, rnd.round_id)
        result.append({"round": vote_service.serialize_round_with_odds(rnd, odds), "odds": odds})
    return result


@router.get("/{round_id}")
async def get_round_details(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise HTTPException(status_code=404, detail="Round not found")
    odds = vote_service.get_round_odds(client, round_id)
    return {"round": vote_service.serialize_round_with_odds(rnd, odds), "odds": odds}


@router.post("/{round_id}/vote")
async def place_vote(
    round_id: UUID,
    body: PlaceVoteBody,
    request: Request,
    auth_user_id: UUID | None = Depends(get_current_user_id_optional),
):
    # Prefer JWT-authenticated user, fall back to body.user_id
    user_id = auth_user_id or body.user_id
    if user_id is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    client = request.app.state.ch_client
    try:
        result = vote_service.place_vote(
            client,
            user_id=user_id,
            round_id=round_id,
            vote_choice=body.vote_choice.value,
            credits_staked=body.credits_staked,
        )
        return result
    except ValueError as e:
        detail = str(e)
        if "already voted" in detail:
            raise HTTPException(status_code=409, detail=detail)
        raise HTTPException(status_code=400, detail=detail)


@router.get("/{round_id}/my-vote")
async def get_my_vote(
    round_id: UUID,
    request: Request,
    auth_user_id: UUID | None = Depends(get_current_user_id_optional),
    user_id: UUID | None = None,
):
    """Return the current user's vote for a round, or null."""
    resolved_user_id = auth_user_id or user_id
    if resolved_user_id is None:
        raise HTTPException(status_code=401, detail="Authentication required")
    client = request.app.state.ch_client
    vote = vote_service.get_user_vote(client, resolved_user_id, round_id)
    if vote is None:
        return None
    return vote.model_dump(mode="json")


@router.get("/{round_id}/votes")
async def list_round_votes(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise HTTPException(status_code=404, detail="Round not found")
    votes = vote_service.get_votes_for_round(client, round_id)
    return [v.model_dump(mode="json") for v in votes]


@router.get("/{round_id}/votes/detailed")
async def list_round_votes_detailed(round_id: UUID, request: Request):
    """Return all votes for a round with usernames resolved."""
    client = request.app.state.ch_client
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise HTTPException(status_code=404, detail="Round not found")

    result = client.query(
        "SELECT v.vote_id, v.round_id, v.article_id, v.user_id, "
        f"       {actor_service.actor_select_sql()}, "
        "       v.vote_choice, v.credits_staked, "
        "       v.payout_received, v.is_correct, v.voted_at "
        "FROM ("
        "  SELECT vote_id, round_id, article_id, user_id, vote_choice, credits_staked, payout_received, is_correct, voted_at "
        "  FROM votes FINAL WHERE round_id = {rid:UUID}"
        ") AS v "
        f"{actor_service.actor_join_sql('v')} "
        "ORDER BY v.voted_at ASC",
        parameters={"rid": str(round_id)},
    )
    import uuid as _uuid
    from datetime import datetime as _dt

    votes = []
    for row in result.result_rows:
        (vote_id, rid, article_id, user_id, username, bot_profile_key,
         vote_choice, credits_staked, payout, is_correct, voted_at) = row
        payload = {
            "vote_id": str(vote_id) if isinstance(vote_id, _uuid.UUID) else vote_id,
            "round_id": str(rid) if isinstance(rid, _uuid.UUID) else rid,
            "article_id": str(article_id) if isinstance(article_id, _uuid.UUID) else article_id,
            "user_id": str(user_id) if isinstance(user_id, _uuid.UUID) else user_id,
            "vote_choice": vote_choice,
            "credits_staked": credits_staked,
            "payout_received": payout,
            "is_correct": is_correct,
            "voted_at": voted_at.isoformat() if isinstance(voted_at, _dt) else str(voted_at),
        }
        payload.update(actor_service.build_actor_summary(username, bot_profile_key))
        votes.append(payload)
    return votes


@router.get("/{round_id}/stream", response_model=None)
async def stream_round_updates(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise HTTPException(status_code=404, detail="Round not found")

    async def event_generator():
        iterations = 0
        async for data in vote_service.stream_round_updates(client, round_id):
            if await request.is_disconnected():
                break
            yield {"event": "round_update", "data": data}
            iterations += 1
            if iterations >= 600:  # 600 × 3s = 30 min max
                break

    return EventSourceResponse(event_generator())
