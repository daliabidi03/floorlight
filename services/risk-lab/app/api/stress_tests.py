"""Le stress testing (ST-00), réservé à la permission `stress_test:run`."""

from dataclasses import asdict
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Query, Response, status

from app.api.dependencies import (
    ClockDependency,
    Publications,
    Scenarios,
    StressExplanations,
    StressModels,
    StressTests,
)
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.stress_scenarios import SHOCK_LABELS, Scenario
from app.domain.variable_links import derive
from app.ml.variable_links import estimated_links
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.stress_tests import (
    BankGapResponse,
    HeatRowResponse,
    LatestComparisonResponse,
    PublicationRequest,
    PublicationSummaryResponse,
    RankedScenarioResponse,
    ScenarioGenerationRequest,
    ScenarioRequest,
    ScenarioResponse,
    ShockBoundsResponse,
    StressExplanationsResponse,
    StressRunResponse,
    StressRunSummaryResponse,
    StressTestRequest,
    shock_bounds,
    to_heat_row,
    to_latest_comparison,
    to_publication_summary,
    to_ranked_response,
    to_run_response,
    to_run_summary,
    to_scenario_response,
)
from app.schemas.variable_links import (
    DerivedScenarioResponse,
    DerivedShockResponse,
    DeriveRequest,
    VariableLinkResponse,
    to_link_response,
)
from app.services.scenario_service import bank_of, check_shocks
from app.services.stress_report import PDF_MEDIA_TYPE, render_stress_report
from floorlight_audit import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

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
    return [
        to_scenario_response(item.kind, item.scenario, item.derived)
        for item in scenarios.listed(user)
    ]


@router.get(
    "/scenarios/bounds",
    operation_id="listShockBounds",
    summary="Ce que chaque curseur de l'éditeur peut valoir",
    response_model=list[ShockBoundsResponse],
)
def list_shock_bounds() -> list[ShockBoundsResponse]:
    return shock_bounds()


@router.get(
    "/scenarios/links",
    operation_id="listVariableLinks",
    summary="Les liens entre variables, estimés sur les séries publiées, retenus ou non (EXT-166)",
    response_model=list[VariableLinkResponse],
)
def list_variable_links() -> list[VariableLinkResponse]:
    return [to_link_response(link) for link in estimated_links()]


@router.post(
    "/scenarios/derive",
    operation_id="deriveScenario",
    summary="Compléter des chocs par les liens estimés ; une variable verrouillée garde sa valeur",
    response_model=DerivedScenarioResponse,
    responses=VALIDATION_RESPONSES,
)
def derive_scenario(body: DeriveRequest) -> DerivedScenarioResponse:
    shocks = {item.variable: tuple(item.values) for item in body.shocks}
    check_shocks(body.horizon, shocks)
    linked, derived = derive(
        Scenario("DRAFT", "Brouillon", "", shocks, body.horizon),
        list(estimated_links()),
        frozenset(body.locked),
    )
    return DerivedScenarioResponse(
        shocks=[
            DerivedShockResponse(variable=variable, label=SHOCK_LABELS[variable], values=list(path))
            for variable, path in linked.shocks.items()
        ],
        derived_variables=sorted(derived),
    )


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


@router.get(
    "/scenarios/heatmaps/{bankCode}",
    operation_id="getScenarioHeatmap",
    summary="Chaque scénario, chaque indicateur, pour une banque",
    response_model=list[HeatRowResponse],
    responses=NOT_FOUND_RESPONSES,
)
def get_scenario_heatmap(
    bank_code: Annotated[str, Path(alias="bankCode", max_length=40)],
    user: CurrentUser,
    scenarios: Scenarios,
) -> list[HeatRowResponse]:
    bank_type = bank_of(bank_code).bank_type
    return [to_heat_row(row, bank_type) for row in scenarios.heatmap(user, bank_code)]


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
    job = tests.enqueue(user, request.bank_codes, request.scenario_codes, request.severity)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/stress-tests",
    operation_id="listStressTests",
    summary="Mes stress tests, du plus récent au plus ancien",
    response_model=list[StressRunSummaryResponse],
)
def list_stress_tests(
    user: CurrentUser, tests: StressTests, publications: Publications
) -> list[StressRunSummaryResponse]:
    published = publications.mine(user.user_id)
    summaries = [to_run_summary(content) for content in tests.runs(user)]
    for summary in summaries:
        summary.is_published = summary.id in published
    return summaries


@router.put(
    "/stress-tests/{runId}/publication",
    operation_id="publishStressTest",
    summary="Publier un de mes stress tests, en lecture seule pour tous (audité)",
    response_model=PublicationSummaryResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def publish_stress_test(
    run_id: Annotated[UUID, Path(alias="runId")],
    request: PublicationRequest,
    user: CurrentUser,
    publications: Publications,
    clock: ClockDependency,
) -> PublicationSummaryResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_publication_summary(
        publications.publish(author, run_id, request.title.strip(), request.note.strip())
    )


@router.delete(
    "/stress-tests/{runId}/publication",
    operation_id="withdrawStressTest",
    summary="Retirer la publication d'un de mes stress tests (audité)",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def withdraw_stress_test(
    run_id: Annotated[UUID, Path(alias="runId")],
    user: CurrentUser,
    publications: Publications,
    clock: ClockDependency,
) -> None:
    publications.withdraw(Author(user, current_correlation_id(), clock()), run_id)


@router.get(
    "/stress-tests/{runId}/report.pdf",
    operation_id="getStressTestReport",
    summary="Le rapport PDF d'un de mes stress tests",
    response_class=Response,
    responses={
        status.HTTP_200_OK: {
            "content": {PDF_MEDIA_TYPE: {"schema": {"type": "string", "format": "binary"}}},
            "description": "Le rapport, à télécharger",
        },
        **NOT_FOUND_RESPONSES,
    },
)
def get_stress_test_report(
    run_id: Annotated[UUID, Path(alias="runId")],
    user: CurrentUser,
    tests: StressTests,
    scenarios: Scenarios,
    clock: ClockDependency,
) -> Response:
    pdf = render_stress_report(tests.run_of(user, run_id), clock(), scenarios.thresholds.current())
    return Response(
        content=pdf,
        media_type=PDF_MEDIA_TYPE,
        headers={
            "Content-Disposition": f'attachment; filename="stress-test-{run_id}.pdf"',
            "Cache-Control": "private, no-store",
        },
    )


@router.get(
    "/stress-tests/{runId}/explanations",
    operation_id="getStressExplanations",
    summary="Quels chocs et quels canaux pèsent, banque par banque",
    response_model=StressExplanationsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_stress_explanations(
    run_id: Annotated[UUID, Path(alias="runId")],
    user: CurrentUser,
    explanations: StressExplanations,
) -> StressExplanationsResponse:
    explained = explanations.explanations(user, run_id)
    return StressExplanationsResponse.model_validate(asdict(explained))


@router.get(
    "/stress-tests/{runId}/bank-gaps",
    operation_id="getStressBankGap",
    summary="Pourquoi deux banques réagissent différemment au même scénario",
    response_model=BankGapResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_stress_bank_gap(
    run_id: Annotated[UUID, Path(alias="runId")],
    first: Annotated[str, Query(max_length=40)],
    second: Annotated[str, Query(max_length=40)],
    user: CurrentUser,
    explanations: StressExplanations,
) -> BankGapResponse:
    return BankGapResponse.model_validate(asdict(explanations.gap(user, run_id, first, second)))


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
