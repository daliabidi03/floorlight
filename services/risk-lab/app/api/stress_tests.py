"""Le stress testing (ST-00), réservé à la permission `stress_test:run`."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import Scenarios, StressModels, StressTests
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.stress_tests import (
    LatestComparisonResponse,
    RankedScenarioResponse,
    ScenarioGenerationRequest,
    ScenarioRequest,
    ScenarioResponse,
    ShockBoundsResponse,
    StressRunResponse,
    StressRunSummaryResponse,
    StressTestRequest,
    shock_bounds,
    to_latest_comparison,
    to_ranked_response,
    to_run_response,
    to_run_summary,
    to_scenario_response,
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
    summary="Les modèles, les crises rejouées, et mes scénarios",
    response_model=list[ScenarioResponse],
)
def list_stress_scenarios(user: CurrentUser, scenarios: Scenarios) -> list[ScenarioResponse]:
    return [to_scenario_response(item.kind, item.scenario) for item in scenarios.listed(user)]


@router.get(
    "/scenarios/bounds",
    operation_id="listShockBounds",
    summary="Ce que chaque curseur de l'éditeur peut valoir",
    response_model=list[ShockBoundsResponse],
)
def list_shock_bounds() -> list[ShockBoundsResponse]:
    return shock_bounds()


@router.post(
    "/scenarios",
    operation_id="saveStressScenario",
    summary="Enregistrer un scénario composé à l'éditeur",
    status_code=status.HTTP_201_CREATED,
    response_model=ScenarioResponse,
    responses=VALIDATION_RESPONSES,
)
def save_stress_scenario(
    request: ScenarioRequest, user: CurrentUser, scenarios: Scenarios
) -> ScenarioResponse:
    saved = scenarios.save(
        user,
        request.name,
        request.description,
        request.horizon,
        {item.variable: tuple(item.values) for item in request.shocks},
    )
    return to_scenario_response(saved.kind, saved.scenario)


@router.delete(
    "/scenarios/{scenarioId}",
    operation_id="deleteStressScenario",
    summary="Retirer un de mes scénarios",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def delete_stress_scenario(
    scenario_id: Annotated[UUID, Path(alias="scenarioId")],
    user: CurrentUser,
    scenarios: Scenarios,
) -> None:
    scenarios.delete(user, scenario_id)


@router.post(
    "/scenarios/generations",
    operation_id="startScenarioGeneration",
    summary="Générer un scénario, Monte Carlo ou inversé : un calcul long",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_scenario_generation(
    request: ScenarioGenerationRequest,
    user: CurrentUser,
    scenarios: Scenarios,
    response: Response,
) -> JobResponse:
    job = scenarios.enqueue_generation(user, request.bank_code, request.kind, request.threshold)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/scenarios/rankings/{bankCode}",
    operation_id="rankStressScenarios",
    summary="Les scénarios classés pour une banque, par sévérité et plausibilité",
    response_model=list[RankedScenarioResponse],
    responses=NOT_FOUND_RESPONSES,
)
def rank_stress_scenarios(
    bank_code: Annotated[str, Path(alias="bankCode", max_length=40)],
    user: CurrentUser,
    scenarios: Scenarios,
) -> list[RankedScenarioResponse]:
    return [to_ranked_response(item) for item in scenarios.ranking(user, bank_code)]


@router.post(
    "/model-comparisons",
    operation_id="startModelComparison",
    summary="Comparer les familles de modèles sur la crise de 2008 : un calcul long",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
)
def start_model_comparison(
    user: CurrentUser, models: StressModels, response: Response
) -> JobResponse:
    job = models.enqueue(user)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/model-comparisons/latest",
    operation_id="getLatestModelComparison",
    summary="La dernière comparaison des modèles, rien s'il n'y en a pas encore",
    response_model=LatestComparisonResponse,
)
def get_latest_model_comparison(models: StressModels) -> LatestComparisonResponse:
    return to_latest_comparison(models.latest())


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
    job = tests.enqueue(user, request.bank_codes, request.scenario_codes)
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
