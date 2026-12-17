from fastapi import APIRouter

from ..schemas.interaction import Interaction, InteractionCreate
from .deals import DatabaseDependency, RequestedDeal


router = APIRouter(prefix="/deals/{deal_id}", tags=["interactions"])


@router.get("/notes")
@router.get("/interactions")
def list_notes(deal: RequestedDeal, database: DatabaseDependency) -> list[Interaction]:
    return database.list_interactions(deal.id)


@router.post("/notes", status_code=201)
@router.post("/interactions", status_code=201)
def create_note(
    note: InteractionCreate, deal: RequestedDeal, database: DatabaseDependency
) -> Interaction:
    return database.create_interaction(deal.id, note)
