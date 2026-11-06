"""Les résultats de tous les utilisateurs (ADM-08), réservés à `results:read`."""

from dataclasses import asdict
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import Engine

from app.api.dependencies import get_database_engine
from app.api.problems import VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.admin_results import ResultSummaryResponse
from app.services.result_catalogue import list_results
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=f"{API_PREFIX}/admin",
    tags=["Administration des résultats"],
    dependencies=[Depends(require_permission("results:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/results",
    operation_id="listMarketResults",
    summary="Les résultats les plus récents de tous les utilisateurs",
    response_model=list[ResultSummaryResponse],
    responses=VALIDATION_RESPONSES,
)
def list_market_results(
    engine: Annotated[Engine, Depends(get_database_engine)],
    query: Annotated[str | None, Query(max_length=80)] = None,
) -> list[ResultSummaryResponse]:
    return [ResultSummaryResponse(**asdict(item)) for item in list_results(engine, query)]
