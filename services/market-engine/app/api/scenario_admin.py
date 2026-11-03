"""Routes de la gestion des scénarios de marché (ADM-10 ; ADR-025 D6).

Réservées à la permission `market_scenario:manage` (formateur, administrateur, ADR-005 §4) ;
chaque changement est inscrit au journal d'audit.
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, Query, status

from app.api.dependencies import Clock, ScenarioAdmin
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.scenarios.definition import CODE_PATTERN
from app.schemas.scenario_admin import (
    AdminScenarioResponse,
    AdminScenarioSummaryResponse,
    ScenarioDefinitionSchema,
    ScenarioStatusRequest,
    to_admin_response,
    to_admin_summary,
)
from app.services.audit_outbox import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission
from floorlight_observability import current_correlation_id

router = APIRouter(
    prefix=f"{API_PREFIX}/admin/market-scenarios",
    tags=["Administration — scénarios de marché"],
    dependencies=[Depends(require_permission("market_scenario:manage"))],
    responses=PERMISSION_RESPONSES,
)

CodePath = Annotated[str, Path(pattern=CODE_PATTERN.pattern, description="Code, ex. krach")]
RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Scénario hors bornes (durée, mouvements, répartition, objectif…)",
    },
    status.HTTP_409_CONFLICT: {"model": ProblemDetail, "description": "Code déjà pris"},
}


def _author(user: CurrentUser, clock: Clock) -> Author:
    return Author(user, current_correlation_id(), clock())


@router.get(
    "",
    operation_id="listManagedScenarios",
    summary="Tous les scénarios, archivés compris, avec leur nombre de parties ; recherche",
    response_model=list[AdminScenarioSummaryResponse],
)
def list_managed_scenarios(
    admin: ScenarioAdmin,
    query: Annotated[str | None, Query(max_length=80, description="Code ou titre")] = None,
) -> list[AdminScenarioSummaryResponse]:
    return [to_admin_summary(item) for item in admin.search(query)]


@router.get(
    "/{code}",
    operation_id="getManagedScenario",
    summary="Un scénario, sa définition complète (phases et leçon comprises)",
    response_model=AdminScenarioResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_managed_scenario(code: CodePath, admin: ScenarioAdmin) -> AdminScenarioResponse:
    return to_admin_response(admin.get(code))


@router.post(
    "",
    operation_id="createScenario",
    summary="Créer un scénario, placé en fin de liste",
    status_code=status.HTTP_201_CREATED,
    response_model=AdminScenarioResponse,
    responses={**VALIDATION_RESPONSES, **RULES},
)
def create_scenario(
    body: ScenarioDefinitionSchema, user: CurrentUser, clock: Clock, admin: ScenarioAdmin
) -> AdminScenarioResponse:
    return to_admin_response(admin.create(body.to_scenario(), _author(user, clock)))


@router.put(
    "/{code}",
    operation_id="updateScenario",
    summary="Modifier un scénario (les parties déjà commencées gardent leur copie)",
    response_model=AdminScenarioResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def update_scenario(
    code: CodePath,
    body: ScenarioDefinitionSchema,
    user: CurrentUser,
    clock: Clock,
    admin: ScenarioAdmin,
) -> AdminScenarioResponse:
    return to_admin_response(admin.update(code, body.to_scenario(), _author(user, clock)))


@router.patch(
    "/{code}/status",
    operation_id="setScenarioStatus",
    summary="Archiver (il ne se lance plus, ses parties restent) ou rétablir un scénario",
    response_model=AdminScenarioResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def set_scenario_status(
    code: CodePath,
    body: ScenarioStatusRequest,
    user: CurrentUser,
    clock: Clock,
    admin: ScenarioAdmin,
) -> AdminScenarioResponse:
    return to_admin_response(admin.set_archived(code, body.is_archived, _author(user, clock)))
