from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from starlette.concurrency import run_in_threadpool

from ..auth import CurrentUserId
from ..schemas.interaction import Interaction, InteractionCreate, InteractionUpdate
from ..services.memory_service import MemoryService, get_memory
from .deals import DatabaseDependency, RequestedDeal


router = APIRouter(prefix="/deals/{deal_id}", tags=["interactions"])


@router.get("/notes")
@router.get("/interactions")
def list_notes(
    deal: RequestedDeal, database: DatabaseDependency, user_id: CurrentUserId
) -> list[Interaction]:
    return database.list_interactions(user_id, deal.id)


@router.post("/notes", status_code=201)
@router.post("/interactions", status_code=201)
async def create_note(
    note: InteractionCreate,
    deal: RequestedDeal,
    database: DatabaseDependency,
    memory: Annotated[MemoryService, Depends(get_memory)],
    user_id: CurrentUserId,
) -> Interaction:
    record = await run_in_threadpool(
        database.create_interaction, user_id, deal.id, note, memory.initial_status
    )
    return await memory.sync(database, user_id, record)


@router.patch("/notes/{interaction_id}")
@router.patch("/interactions/{interaction_id}")
async def update_note(
    interaction_id: int,
    body: InteractionUpdate,
    deal: RequestedDeal,
    database: DatabaseDependency,
    memory: Annotated[MemoryService, Depends(get_memory)],
    user_id: CurrentUserId,
) -> Interaction:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    updated = await run_in_threadpool(
        database.update_interaction,
        user_id,
        deal.id,
        interaction_id,
        changes,
        memory.initial_status,
    )
    if updated is None:
        raise HTTPException(status_code=404, detail="Interaction not found")
    return await memory.sync(database, user_id, updated)


@router.delete("/notes/{interaction_id}", status_code=204)
@router.delete("/interactions/{interaction_id}", status_code=204)
def delete_note(
    interaction_id: int,
    deal: RequestedDeal,
    database: DatabaseDependency,
    user_id: CurrentUserId,
) -> Response:
    if not database.delete_interaction(user_id, deal.id, interaction_id):
        raise HTTPException(status_code=404, detail="Interaction not found")
    return Response(status_code=204)
