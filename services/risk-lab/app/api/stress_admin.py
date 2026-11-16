"""Routes de l'administration du stress testing (ADM-05, ADR-037 D10)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query, status

from app.api.dependencies import ClockDependency, StressAdmin
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.bank_panel import IndicatorCode
from app.schemas.stress_admin import (
    ManagedScenarioResponse,
    ScenarioStatusRequest,
    ThresholdRequest,
    ThresholdResponse,
    to_managed_scenario,
    to_threshold_response,
)
from app.schemas.stress_tests import ScenarioRequest
from app.services.bank_catalogue import starting_values
from floorlight_audit import Author
from floorlight_auth import (
    PERMISSION_RESPONSES,
    CurrentUser,
    require_any_permission,
    require_permission,
)
from floorlight_observability import current_correlation_id

PERMISSION = "stress_scenario:manage"
# Lire les scénarios et les seuils des zones (EXT-123, ADR-086) : l'analyste, qui lance les
# stress tests et lit leurs verdicts (`stress_test:run`), comme l'administration qui les écrit.
# Écrire reste à l'administration seule.
READERS = Depends(require_any_permission("stress_test:run", PERMISSION))
WRITERS = Depends(require_permission(PERMISSION))

router = APIRouter(
    prefix=f"{API_PREFIX}/admin",
    tags=["Administration du stress testing"],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/stress-scenarios",
    operation_id="listManagedStressScenarios",
    summary="Les modèles, les crises et les scénarios partagés, archivés compris",
    response_model=list[ManagedScenarioResponse],
    responses=VALIDATION_RESPONSES,
    dependencies=[READERS],
)
def list_managed_stress_scenarios(
    admin: StressAdmin, query: Annotated[str | None, Query(max_length=80)] = None
) -> list[ManagedScenarioResponse]:
    return [to_managed_scenario(item) for item in admin.managed(query)]


@router.post(
    "/stress-scenarios",
    operation_id="createSharedStressScenario",
    summary="Publier un scénario pour tous les analystes (action auditée)",
    status_code=status.HTTP_201_CREATED,
    response_model=ManagedScenarioResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[WRITERS],
)
def create_shared_stress_scenario(
    request: ScenarioRequest, user: CurrentUser, admin: StressAdmin, clock: ClockDependency
) -> ManagedScenarioResponse:
    author = Author(user, current_correlation_id(), clock())
    created = admin.create(
        author,
        request.name,
        request.description,
        request.horizon,
        {item.variable: tuple(item.values) for item in request.shocks},
    )
    return to_managed_scenario(created)


@router.put(
    "/stress-scenarios/{code}",
    operation_id="updateSharedStressScenario",
    summary="Modifier un scénario partagé (action auditée)",
    response_model=ManagedScenarioResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
    dependencies=[WRITERS],
)
def update_shared_stress_scenario(
    code: Annotated[str, Path(max_length=40)],
    request: ScenarioRequest,
    user: CurrentUser,
    admin: StressAdmin,
    clock: ClockDependency,
) -> ManagedScenarioResponse:
    author = Author(user, current_correlation_id(), clock())
    updated = admin.update(
        author,
        code,
        request.name,
        request.description,
        request.horizon,
        {item.variable: tuple(item.values) for item in request.shocks},
    )
    return to_managed_scenario(updated)


@router.put(
    "/stress-scenarios/{code}/status",
    operation_id="setStressScenarioStatus",
    summary="Archiver ou réactiver un scénario (action auditée)",
    response_model=ManagedScenarioResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
    dependencies=[WRITERS],
)
def set_stress_scenario_status(
    code: Annotated[str, Path(max_length=40)],
    request: ScenarioStatusRequest,
    user: CurrentUser,
    admin: StressAdmin,
    clock: ClockDependency,
) -> ManagedScenarioResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_managed_scenario(admin.set_archived(author, code, request.is_archived))


@router.get(
    "/stress-thresholds",
    operation_id="listStressThresholds",
    summary="Les seuils des zones verte, orange et rouge",
    response_model=list[ThresholdResponse],
    dependencies=[READERS],
)
def list_stress_thresholds(admin: StressAdmin) -> list[ThresholdResponse]:
    values = starting_values()
    return [to_threshold_response(item, values) for item in admin.managed_thresholds()]


@router.put(
    "/stress-thresholds/{code}",
    operation_id="setStressThreshold",
    summary="Régler les seuils d'un indicateur (action auditée)",
    response_model=ThresholdResponse,
    responses=VALIDATION_RESPONSES,
    dependencies=[WRITERS],
)
def set_stress_threshold(
    code: Annotated[IndicatorCode, Path()],
    request: ThresholdRequest,
    user: CurrentUser,
    admin: StressAdmin,
    clock: ClockDependency,
) -> ThresholdResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_threshold_response(
        admin.set_threshold(author, code, request.orange, request.red), starting_values()
    )
