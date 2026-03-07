from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field
from sse_starlette.sse import EventSourceResponse

from ..schemas import CredibilityVote
from ..services import vote_service

router = APIRouter(prefix="/rounds", tags=["rounds"])


MAX_CREDITS_STAKED = 10_000


class PlaceVoteBody(BaseModel):
    user_id: UUID
    vote_choice: CredibilityVote
    credits_staked: int = Field(gt=0, le=MAX_CREDITS_STAKED)


class CreateRoundBody(BaseModel):
    article_id: UUID


@router.post("")
async def create_round(body: CreateRoundBody, request: Request):
    client = request.app.state.ch_client
    try:
        result = vote_service.create_round(client, body.article_id)
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/active")
async def get_active_round(request: Request):
    client = request.app.state.ch_client
    rnd = vote_service.get_active_round(client)
    if rnd is None:
        raise HTTPException(status_code=404, detail="No active round")
    odds = vote_service.get_round_odds(client, rnd.round_id)
    return {"round": rnd.model_dump(mode="json"), "odds": odds}


@router.get("/{round_id}")
async def get_round_details(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise HTTPException(status_code=404, detail="Round not found")
    odds = vote_service.get_round_odds(client, round_id)
    return {"round": rnd.model_dump(mode="json"), "odds": odds}


@router.post("/{round_id}/vote")
async def place_vote(round_id: UUID, body: PlaceVoteBody, request: Request):
    client = request.app.state.ch_client
    try:
        result = vote_service.place_vote(
            client,
            user_id=body.user_id,
            round_id=round_id,
            vote_choice=body.vote_choice.value,
            credits_staked=body.credits_staked,
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{round_id}/votes")
async def list_round_votes(round_id: UUID, request: Request):
    client = request.app.state.ch_client
    rnd = vote_service.get_round_by_id(client, round_id)
    if rnd is None:
        raise HTTPException(status_code=404, detail="Round not found")
    votes = vote_service.get_votes_for_round(client, round_id)
    return [v.model_dump(mode="json") for v in votes]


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
