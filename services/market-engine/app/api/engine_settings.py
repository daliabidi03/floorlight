"""Routes des réglages du moteur (ADM-06) : lecture et changement du mode des données.

Réservées à la permission `simulation_settings:manage` (administrateur, ADR-005 §4) ; chaque
changement est inscrit au journal d'audit (ADR-007 D12).
"""

from typing import Any

from fastapi import APIRouter, Depends, status

from app.api.dependencies import Clock, EngineSettingsManager
from app.api.problems import VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.engine_settings import (
    EngineSettingsResponse,
    EngineSettingsUpdate,
    to_engine_settings_response,
)
from app.services.engine_settings_service import SettingsChange
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission
from floorlight_observability import current_correlation_id

PERMISSION = "simulation_settings:manage"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Paramètres de simulation"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

CHANGE_RESPONSES: dict[int | str, dict[str, Any]] = {
    **VALIDATION_RESPONSES,
    status.HTTP_409_CONFLICT: {
        "model": ProblemDetail,
        "description": "Les réglages ont changé depuis leur lecture",
    },
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Mode indisponible, ou date de départ hors de l'historique",
    },
}


@router.get(
    "/engine-settings",
    operation_id="getEngineSettings",
    summary="Réglages du moteur : mode des données, vitesse et départ du rejeu",
    response_model=EngineSettingsResponse,
)
def get_engine_settings(manager: EngineSettingsManager) -> EngineSettingsResponse:
    return to_engine_settings_response(manager.current())


@router.put(
    "/engine-settings",
    operation_id="updateEngineSettings",
    summary="Changer le mode des données (suivi par le fil des prix dans la seconde, audité)",
    response_model=EngineSettingsResponse,
    responses=CHANGE_RESPONSES,
)
def update_engine_settings(
    update: EngineSettingsUpdate,
    manager: EngineSettingsManager,
    user: CurrentUser,
    clock: Clock,
) -> EngineSettingsResponse:
    change = SettingsChange(
        mode=update.mode,
        replay_speed=update.replay_speed,
        replay_start_date=update.replay_start_date,
        expected_version=update.version,
    )
    view = manager.update(change, user, current_correlation_id(), clock())
    return to_engine_settings_response(view)
