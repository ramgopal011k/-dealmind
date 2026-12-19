from typing import Annotated

from fastapi import APIRouter, Depends, Request
from starlette.concurrency import run_in_threadpool

from ..auth import CurrentUserId
from ..schemas.ai import Answer, AskRequest, Briefing
from ..services.llm_service import LLMService
from ..services.memory_service import MemoryService, get_memory
from .deals import DatabaseDependency, RequestedDeal, get_deal


router = APIRouter(prefix="/deals/{deal_id}", tags=["ai"])


def get_llm(request: Request) -> LLMService:
    return request.app.state.llm


LLMDependency = Annotated[LLMService, Depends(get_llm)]
MemoryDependency = Annotated[MemoryService, Depends(get_memory)]


@router.post("/briefing")
async def briefing(
    deal: RequestedDeal,
    database: DatabaseDependency,
    llm: LLMDependency,
    memory: MemoryDependency,
    user_id: CurrentUserId,
) -> Briefing:
    detail = await run_in_threadpool(get_deal, deal, database, user_id)
    history = await memory.context(
        database, user_id, deal.id, detail.interactions,
        "Customer concerns, unresolved objections, purchase delays, and recent developments",
    )
    return await run_in_threadpool(llm.briefing, deal, history, detail.risk_level.lower())


@router.post("/ask")
async def ask(
    body: AskRequest, deal: RequestedDeal, database: DatabaseDependency,
    llm: LLMDependency, memory: MemoryDependency, user_id: CurrentUserId,
) -> Answer:
    records = await run_in_threadpool(database.list_interactions, user_id, deal.id)
    history = await memory.context(database, user_id, deal.id, records, body.question)
    return await run_in_threadpool(llm.answer, deal, history, body.question)
