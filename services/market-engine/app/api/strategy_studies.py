"""Routes de la robustesse des stratégies (EXT-14, EXT-15), réservées à `strategy:run`."""

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import DataSources, StrategyStudies
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.backtests import JobResponse, to_job_response
from app.schemas.strategy_studies import (
    PathsRequest,
    PathsStudyResponse,
    StudySummaryResponse,
    TuningRequest,
    TuningStudyResponse,
    UncertaintyStudyResponse,
    source_codes_of,
    to_paths,
    to_summary,
    to_tuning,
    to_uncertainty,
)
from app.services.strategy_study_service import PATHS, TUNING, UNCERTAINTY
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission

RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Stratégie sans réglage, ou période hors de l'historique",
    },
}

StudyPath = Annotated[UUID, Path(alias="studyId")]

router = APIRouter(
    prefix=f"{API_PREFIX}/strategy-studies",
    tags=["Stratégies"],
    dependencies=[Depends(require_permission("strategy:run"))],
    responses=PERMISSION_RESPONSES,
)


@router.post(
    "/tunings",
    operation_id="startTuningStudy",
    summary="Régler une stratégie sur 80 % des séances, la juger sur les 20 % restantes",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def start_tuning_study(
    request: TuningRequest, user: CurrentUser, studies: StrategyStudies, response: Response
) -> JobResponse:
    job = studies.start_tuning(
        user.user_id,
        request.symbol,
        request.first_day,
        request.last_day,
        request.initial_capital,
        request.template_id,
    )
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.post(
    "/paths",
    operation_id="startPathsStudy",
    summary="Rejouer une stratégie sur 200 historiques rééchantillonnés",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_paths_study(
    request: PathsRequest, user: CurrentUser, studies: StrategyStudies, response: Response
) -> JobResponse:
    job = studies.start_paths(user.user_id, request.backtest_id, request.strategy_key)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "",
    operation_id="listStrategyStudies",
    summary="Mes études de robustesse",
    response_model=list[StudySummaryResponse],
)
def list_strategy_studies(
    user: CurrentUser, studies: StrategyStudies
) -> list[StudySummaryResponse]:
    return [to_summary(row) for row in studies.studies(user.user_id)]


@router.get(
    "/tunings/{studyId}",
    operation_id="getTuningStudy",
    summary="Une étude de réglage, telle qu'elle a été calculée",
    response_model=TuningStudyResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_tuning_study(
    study_id: StudyPath, user: CurrentUser, studies: StrategyStudies, sources: DataSources
) -> TuningStudyResponse:
    row = studies.study(user.user_id, study_id, TUNING)
    return to_tuning(row, sources.find_all(source_codes_of(row)))


@router.get(
    "/paths/{studyId}",
    operation_id="getPathsStudy",
    summary="Un éventail de chemins, tel qu'il a été calculé",
    response_model=PathsStudyResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_paths_study(
    study_id: StudyPath, user: CurrentUser, studies: StrategyStudies, sources: DataSources
) -> PathsStudyResponse:
    row = studies.study(user.user_id, study_id, PATHS)
    return to_paths(row, sources.find_all(source_codes_of(row)))


@router.post(
    "/uncertainty",
    operation_id="startUncertaintyStudy",
    summary="Éprouver une stratégie face à l'incertitude : autres histoires, frais et réglages",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_uncertainty_study(
    request: PathsRequest, user: CurrentUser, studies: StrategyStudies, response: Response
) -> JobResponse:
    job = studies.start_uncertainty(user.user_id, request.backtest_id, request.strategy_key)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/uncertainty/{studyId}",
    operation_id="getUncertaintyStudy",
    summary="Un test face à l'incertitude, tel qu'il a été calculé",
    response_model=UncertaintyStudyResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_uncertainty_study(
    study_id: StudyPath, user: CurrentUser, studies: StrategyStudies, sources: DataSources
) -> UncertaintyStudyResponse:
    row = studies.study(user.user_id, study_id, UNCERTAINTY)
    return to_uncertainty(row, sources.find_all(source_codes_of(row)))
