from typing import Annotated

from fastapi import APIRouter, Depends, Request

from ..schemas.ai import Answer, AskRequest, Briefing
from ..services.llm_service import LLMService
from ..services.memory_service import MAX_INTERACTIONS, original_history
from .deals import DatabaseDependency, RequestedDeal, get_deal


router = APIRouter(prefix="/deals/{deal_id}", tags=["ai"])


def get_llm(request: Request) -> LLMService:
    return request.app.state.llm


LLMDependency = Annotated[LLMService, Depends(get_llm)]


@router.post("/briefing")
def briefing(deal: RequestedDeal, database: DatabaseDependency, llm: LLMDependency) -> Briefing:
    detail = get_deal(deal, database)
    return llm.briefing(deal, original_history(detail.interactions), detail.risk_level.lower())


@router.post("/ask")
def ask(
    body: AskRequest, deal: RequestedDeal, database: DatabaseDependency, llm: LLMDependency
) -> Answer:
    history = database.list_interactions(deal.id, latest=MAX_INTERACTIONS)
    return llm.answer(deal, original_history(history), body.question)
