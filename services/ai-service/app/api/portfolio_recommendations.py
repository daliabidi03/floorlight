"""Routes des recommandations de portefeuille (IA-PRD-02, ADR-028 D12).

Le calcul est long : `202 Accepted` et son job (ADR-002 D8). Chacun ne lit que ses portefeuilles :
core-api le vérifie pour la demande, et la lecture filtre sur le propriétaire.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.dependencies import PortfolioRecommendations
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.portfolio_recommendations import (
    LatestRecommendationResponse,
    PortfolioRecommendationRequest,
    RecommendationSummaryResponse,
    to_latest_response,
    to_recommendation_summary,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Recommandations"],
    dependencies=[Depends(require_permission("ai:use"))],
    responses=PERMISSION_RESPONSES,
)


@router.post(
    "/portfolio-recommendations",
    operation_id="startPortfolioRecommendation",
    summary="Demander une proposition de rééquilibrage pour un portefeuille",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def start_portfolio_recommendation(
    request: PortfolioRecommendationRequest,
    user: CurrentUser,
    recommendations: PortfolioRecommendations,
    response: Response,
) -> JobResponse:
    job = recommendations.enqueue(user, request.portfolio_id)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/portfolio-recommendations/mine",
    operation_id="listMyPortfolioRecommendations",
    summary="Mes propositions, de la plus récente à la plus ancienne",
    response_model=list[RecommendationSummaryResponse],
)
def list_my_portfolio_recommendations(
    user: CurrentUser, recommendations: PortfolioRecommendations
) -> list[RecommendationSummaryResponse]:
    return [to_recommendation_summary(item) for item in recommendations.of_user(user)]


@router.get(
    "/portfolio-recommendations",
    operation_id="getLatestPortfolioRecommendation",
    summary="La dernière proposition pour un portefeuille, rien s'il n'y en a pas encore",
    response_model=LatestRecommendationResponse,
    responses=VALIDATION_RESPONSES,
)
def get_latest_portfolio_recommendation(
    portfolio_id: Annotated[UUID, Query(alias="portfolioId")],
    user: CurrentUser,
    recommendations: PortfolioRecommendations,
) -> LatestRecommendationResponse:
    return to_latest_response(recommendations.latest(user, portfolio_id))
