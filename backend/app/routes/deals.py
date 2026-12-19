from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Response

from ..auth import CurrentUserId
from ..database import Database, get_database
from ..schemas.deal import Deal, DealCreate, DealImport, DealUpdate
from ..schemas.portfolio import DealDetail, DealSummary, Signal
from ..services.portfolio_service import assess_deal, load_portfolio


router = APIRouter(prefix="/deals", tags=["deals"])
DatabaseDependency = Annotated[Database, Depends(get_database)]


def require_deal(
    deal_id: Annotated[int, Path(gt=0)], database: DatabaseDependency, user_id: CurrentUserId
) -> Deal:
    deal = database.get_deal(user_id, deal_id)
    if deal is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return deal


RequestedDeal = Annotated[Deal, Depends(require_deal)]


@router.get("")
def list_deals(
    database: DatabaseDependency,
    user_id: CurrentUserId,
    search: Annotated[str, Query(max_length=200)] = "",
) -> list[DealSummary]:
    deals, _ = load_portfolio(database, datetime.now(UTC), user_id, search.strip())
    return deals


@router.post("", status_code=201)
def create_deal(deal: DealCreate, database: DatabaseDependency, user_id: CurrentUserId) -> DealSummary:
    return assess_deal(database.create_deal(user_id, deal), [], datetime.now(UTC))


@router.post("/import", status_code=201)
def import_deals(
    body: DealImport, database: DatabaseDependency, user_id: CurrentUserId
) -> list[DealSummary]:
    now = datetime.now(UTC)
    return [
        assess_deal(deal, [], now)
        for deal in database.create_deals(user_id, body.deals)
    ]


@router.get("/{deal_id}")
def get_deal(
    deal: RequestedDeal, database: DatabaseDependency, user_id: CurrentUserId
) -> DealDetail:
    return assess_deal(deal, database.list_interactions(user_id, deal.id), datetime.now(UTC))


@router.patch("/{deal_id}")
def update_deal(
    deal: RequestedDeal, body: DealUpdate, database: DatabaseDependency, user_id: CurrentUserId
) -> DealDetail:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    updated = database.update_deal(user_id, deal.id, changes) if changes else deal
    if updated is None:
        raise HTTPException(status_code=404, detail="Deal not found")
    return assess_deal(updated, database.list_interactions(user_id, deal.id), datetime.now(UTC))


@router.delete("/{deal_id}", status_code=204)
def delete_deal(
    deal: RequestedDeal, database: DatabaseDependency, user_id: CurrentUserId
) -> Response:
    if not database.delete_deal(user_id, deal.id):
        raise HTTPException(status_code=404, detail="Deal not found")
    return Response(status_code=204)


@router.get("/{deal_id}/risks")
def get_deal_risks(
    deal: RequestedDeal, database: DatabaseDependency, user_id: CurrentUserId
) -> list[Signal]:
    return get_deal(deal, database, user_id).risks
