"""Routes des scénarios de marché jouables (FOR-05 ; ADR-025).

Réservées à la permission `academy:learn` : ce sont des exercices de l'Académie. Une partie ne se
lit et ne se joue que par son joueur (404 pour tout autre). Chaque coup est court (une séance se
joue en quelques millisecondes) : il répond tout de suite, sans job.
"""

from decimal import Decimal
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import Scenarios
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.scenarios.game import ScenarioOrder
from app.schemas.scenario_candles import RunCandlesResponse, to_run_candles_response
from app.schemas.scenarios import (
    AdvanceRequest,
    ScenarioOrderRequest,
    ScenarioResponse,
    ScenarioRunCreateRequest,
    ScenarioRunResponse,
    ScenarioRunSummaryResponse,
    to_run_response,
    to_run_summary_response,
    to_scenario_response,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Scénarios de marché"],
    dependencies=[Depends(require_permission("academy:learn"))],
    responses=PERMISSION_RESPONSES,
)

RunIdPath = Annotated[UUID, Path(alias="runId")]
MOVE_RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Partie terminée, vente à découvert, actif inconnu, trop d'ordres",
    },
}


@router.get(
    "/scenarios",
    operation_id="listScenarios",
    summary="Les scénarios jouables : situation, objectif, durée, répartition de départ",
    response_model=list[ScenarioResponse],
)
def list_scenarios(scenarios: Scenarios) -> list[ScenarioResponse]:
    return [to_scenario_response(stored.scenario) for stored in scenarios.playable()]


@router.post(
    "/scenario-runs",
    operation_id="startScenarioRun",
    summary="Commencer une partie : cours générés avec une graine, rien de l'avenir révélé",
    status_code=status.HTTP_201_CREATED,
    response_model=ScenarioRunResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_scenario_run(
    body: ScenarioRunCreateRequest, user: CurrentUser, scenarios: Scenarios
) -> ScenarioRunResponse:
    return to_run_response(scenarios.start(user.user_id, body.scenario_code))


@router.get(
    "/scenario-runs",
    operation_id="listScenarioRuns",
    summary="Mes parties, de la plus récente à la plus ancienne",
    response_model=list[ScenarioRunSummaryResponse],
)
def list_scenario_runs(user: CurrentUser, scenarios: Scenarios) -> list[ScenarioRunSummaryResponse]:
    return [to_run_summary_response(summary) for summary in scenarios.runs(user.user_id)]


@router.get(
    "/scenario-runs/{runId}",
    operation_id="getScenarioRun",
    summary="Une de mes parties, jusqu'à la séance jouée ; le débriefing à la fin",
    response_model=ScenarioRunResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_scenario_run(
    run_id: RunIdPath, user: CurrentUser, scenarios: Scenarios
) -> ScenarioRunResponse:
    return to_run_response(scenarios.run(user.user_id, run_id))


@router.get(
    "/scenario-runs/{runId}/candles",
    operation_id="getScenarioRunCandles",
    summary="Les chandeliers des séances jouées : vrais pour une crise réelle, sinon calculés",
    response_model=RunCandlesResponse,
    responses={**NOT_FOUND_RESPONSES, **MOVE_RULES},
)
def get_scenario_run_candles(
    run_id: RunIdPath, user: CurrentUser, scenarios: Scenarios
) -> RunCandlesResponse:
    return to_run_candles_response(scenarios.run_candles(user.user_id, run_id))


@router.post(
    "/scenario-runs/{runId}/orders",
    operation_id="placeScenarioOrder",
    summary="Passer un ordre au marché, exécuté à l'ouverture de la séance suivante",
    response_model=ScenarioRunResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **MOVE_RULES},
)
def place_scenario_order(
    run_id: RunIdPath, body: ScenarioOrderRequest, user: CurrentUser, scenarios: Scenarios
) -> ScenarioRunResponse:
    order = ScenarioOrder(body.asset, body.side, Decimal(body.quantity))
    return to_run_response(scenarios.place_order(user.user_id, run_id, order))


@router.delete(
    "/scenario-runs/{runId}/orders",
    operation_id="cancelScenarioOrders",
    summary="Annuler les ordres en attente",
    response_model=ScenarioRunResponse,
    responses={**NOT_FOUND_RESPONSES, **MOVE_RULES},
)
def cancel_scenario_orders(
    run_id: RunIdPath, user: CurrentUser, scenarios: Scenarios
) -> ScenarioRunResponse:
    return to_run_response(scenarios.cancel_orders(user.user_id, run_id))


@router.post(
    "/scenario-runs/{runId}/advance",
    operation_id="advanceScenarioRun",
    summary="Jouer une à cinq séances : les ordres en attente à l'ouverture, puis les clôtures",
    response_model=ScenarioRunResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **MOVE_RULES},
)
def advance_scenario_run(
    run_id: RunIdPath, body: AdvanceRequest, user: CurrentUser, scenarios: Scenarios
) -> ScenarioRunResponse:
    return to_run_response(scenarios.advance(user.user_id, run_id, body.sessions))
