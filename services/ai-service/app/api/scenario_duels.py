"""Routes du duel contre l'agent sur une crise réelle (EXT-02, ADR-040 D8)."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import ScenarioDuels
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.scenario_duel import (
    ScenarioDuelRequest,
    ScenarioDuelResponse,
    to_duel_response,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

router = APIRouter(
    prefix=f"{API_PREFIX}/scenario-duels",
    tags=["Agent de trading"],
    dependencies=[Depends(require_permission("ai:use"))],
    responses=PERMISSION_RESPONSES,
)


@router.post(
    "",
    operation_id="startScenarioDuel",
    summary="Défier l'agent sur une crise réelle terminée (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_scenario_duel(
    request: ScenarioDuelRequest, user: CurrentUser, duels: ScenarioDuels, response: Response
) -> JobResponse:
    job = duels.enqueue(user, request.run_id)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/{runId}",
    operation_id="getScenarioDuel",
    summary="Le classement et le débriefing du duel d'une partie ; rien tant qu'il n'est pas joué",
    response_model=ScenarioDuelResponse | None,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_scenario_duel(
    run_id: Annotated[UUID, Path(alias="runId")], user: CurrentUser, duels: ScenarioDuels
) -> ScenarioDuelResponse | None:
    view = duels.duel(user, run_id)
    return None if view is None else to_duel_response(run_id, view)
