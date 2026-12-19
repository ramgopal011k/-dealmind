from fastapi import APIRouter

from ..auth import CurrentUserId
from ..schemas.portfolio import PortfolioIntelligence
from ..services.portfolio_service import build_intelligence
from .deals import DatabaseDependency


router = APIRouter(prefix="/intelligence", tags=["intelligence"])


@router.get("")
def intelligence(database: DatabaseDependency, user_id: CurrentUserId) -> PortfolioIntelligence:
    return build_intelligence(database, user_id)
