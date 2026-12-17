from fastapi import APIRouter

from ..schemas.portfolio import Dashboard
from ..services.portfolio_service import build_dashboard
from .deals import DatabaseDependency


router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def dashboard(database: DatabaseDependency) -> Dashboard:
    return build_dashboard(database)
