"""Le stress testing (ST-00), réservé à la permission `stress_test:run`."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import StressTests
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.stress_tests import (
    ScenarioResponse,
    StressRunResponse,
    StressRunSummaryResponse,
    StressTestRequest,
    predefined_scenarios,
    to_run_response,
    to_run_summary,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stress testing"],
    dependencies=[Depends(require_permission("stress_test:run"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/scenarios",
    operation_id="listStressScenarios",
    summary="Les scénarios prédéfinis",
    response_model=list[ScenarioResponse],
)
def list_stress_scenarios() -> list[ScenarioResponse]:
    return predefined_scenarios()


@router.post(
    "/stress-tests",
    operation_id="startStressTest",
    summary="Lancer un stress test : un calcul long, suivi par son job",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_stress_test(
    request: StressTestRequest, user: CurrentUser, tests: StressTests, response: Response
) -> JobResponse:
    job = tests.enqueue(user, request.bank_codes, request.scenario_code)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/stress-tests",
    operation_id="listStressTests",
    summary="Mes stress tests, du plus récent au plus ancien",
    response_model=list[StressRunSummaryResponse],
)
def list_stress_tests(user: CurrentUser, tests: StressTests) -> list[StressRunSummaryResponse]:
    return [to_run_summary(content) for content in tests.runs(user)]


@router.get(
    "/stress-tests/{runId}",
    operation_id="getStressTest",
    summary="Un stress test, tel qu'il a été calculé",
    response_model=StressRunResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_stress_test(
    run_id: Annotated[UUID, Path(alias="runId")], user: CurrentUser, tests: StressTests
) -> StressRunResponse:
    return to_run_response(tests.run_of(user, run_id))
