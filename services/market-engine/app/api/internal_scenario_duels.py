"""Une partie finie, lue par ai-service pour le duel contre l'agent (EXT-02, ADR-040 D8)."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Path, Query

from app.api.dependencies import Scenarios
from app.domain.scenarios.definition import SCENARIO_CURRENCY
from app.schemas.scenario_duel import DuelContextResponse
from app.services.errors import RuleViolationError

router = APIRouter(tags=["Interne"], prefix="/scenario-runs")

# L'agent joue l'actif principal de la crise : son calendrier est celui de la partie
DUEL_ASSET = "ACTIONS"


@router.get(
    "/{runId}/duel",
    operation_id="readDuelContext",
    summary="Le résultat d'une partie finie sur une crise réelle, à son seul propriétaire",
    response_model=DuelContextResponse,
)
def read_duel_context(
    run_id: Annotated[UUID, Path(alias="runId")],
    owner_id: Annotated[UUID, Query(alias="ownerId")],
    scenarios: Scenarios,
) -> DuelContextResponse:
    view = scenarios.run(owner_id, run_id)
    scenario = view.run.scenario
    if scenario.history is None:
        raise RuleViolationError(
            "DUEL_NEEDS_REAL_CRISIS",
            "Le duel se joue sur une crise réelle : l'agent a besoin de son vrai passé.",
        )
    if view.debrief is None:
        raise RuleViolationError("DUEL_RUN_NOT_FINISHED", "Terminez d'abord la partie.")
    return DuelContextResponse(
        code=scenario.code,
        title=scenario.title,
        capital=scenario.capital,
        currency=SCENARIO_CURRENCY,
        first_day=scenario.history.first_day,
        last_day=scenario.history.last_day,
        symbol=scenario.history.symbols[DUEL_ASSET],
        player_value=view.debrief.final_value,
        player_return=view.debrief.total_return,
        reference_value=view.debrief.reference_values[-1],
        reference_return=view.debrief.reference_return,
    )
