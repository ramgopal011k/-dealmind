from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from ..database import Database, get_database
from ..schemas.deal import Deal, DealCreate
from ..schemas.portfolio import DealDetail, DealSummary, Signal
from ..services.portfolio_service import assess_deal, load_portfolio


router = APIRouter(prefix="/deals", tags=["deals"])
DatabaseDependency = Annotated[Database, Depends(get_database)]


def require_deal(deal_id: Annotated[int, Path(gt=0)], database: DatabaseDependency) -> Deal:
    deal = database.get_deal(deal_id)
    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return deal


RequestedDeal = Annotated[Deal, Depends(require_deal)]


@router.get("")
def list_deals(
    database: DatabaseDependency, search: Annotated[str, Query(max_length=200)] = ""
) -> list[DealSummary]:
    deals, _ = load_portfolio(database, datetime.now(UTC), search.strip().casefold())
    return deals


@router.post("", status_code=201)
def create_deal(deal: DealCreate, database: DatabaseDependency) -> DealSummary:
    return assess_deal(database.create_deal(deal), [], datetime.now(UTC))


@router.get("/{deal_id}")
def get_deal(deal: RequestedDeal, database: DatabaseDependency) -> DealDetail:
    return assess_deal(deal, database.list_interactions(deal.id), datetime.now(UTC))


@router.get("/{deal_id}/risks")
def get_deal_risks(deal: RequestedDeal, database: DatabaseDependency) -> list[Signal]:
    return get_deal(deal, database).risks
