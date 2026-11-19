"""Route `GET /api/v1/market/my-analyses` : mes analyses du moteur de marché en une lecture.

L'écran « Mes analyses » montre toutes les analyses ensemble (UI-09, EXT-30) : les quatre lectures
séparées du moteur (backtests, tests de robustesse, paires, calculs longs) sont rendues ensemble,
telles quelles (NFR-01, ADR-094). Chaque partie garde sa permission : sans `strategy:run`, elle
vaut null. Elles restent lisibles seules, pour les relectures après un calcul.
"""

from fastapi import APIRouter

from app.api.dependencies import Backtests, PairsBacktests, StrategyStudies
from app.core.config import API_PREFIX
from app.schemas.backtests import to_job_response, to_summary_response
from app.schemas.my_analyses import MyMarketAnalysesResponse
from app.schemas.pairs_backtests import to_pairs_summary_response
from app.schemas.strategy_studies import to_summary
from floorlight_auth import CurrentUser

STRATEGY_PERMISSION = "strategy:run"

router = APIRouter(prefix=API_PREFIX, tags=["Calculs longs"])


@router.get(
    "/my-analyses",
    operation_id="getMyMarketAnalyses",
    summary="Mes backtests, tests de robustesse, backtests de paires et calculs, en une lecture",
    response_model=MyMarketAnalysesResponse,
)
def get_my_market_analyses(
    user: CurrentUser,
    backtests: Backtests,
    studies: StrategyStudies,
    pairs_backtests: PairsBacktests,
) -> MyMarketAnalysesResponse:
    can_run_strategies = user.has_permission(STRATEGY_PERMISSION)
    return MyMarketAnalysesResponse(
        backtests=[to_summary_response(item) for item in backtests.summaries(user.user_id)]
        if can_run_strategies
        else None,
        strategy_studies=[to_summary(row) for row in studies.studies(user.user_id)]
        if can_run_strategies
        else None,
        pairs_backtests=[
            to_pairs_summary_response(item) for item in pairs_backtests.summaries(user.user_id)
        ]
        if can_run_strategies
        else None,
        jobs=[to_job_response(job) for job in backtests.jobs_of(user.user_id)],
    )
