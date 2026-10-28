"""Routes des paramètres des modèles de prix (ADM-06) : volatilités, dérives, sauts, courbes.

Réservées à la permission `simulation_settings:manage` (administrateur, ADR-005 §4) ; chaque
changement est inscrit au journal d'audit et suivi par le fil des prix dans la seconde
(ADR-007 D18).
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import Clock, ModelParametersManager
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.instrument import SYMBOL_PATTERN
from app.schemas.model_parameters import (
    CurveParametersResponse,
    InstrumentParametersResponse,
    ModelParametersResponse,
    ParametersUpdate,
    to_curve_response,
    to_instrument_response,
    to_model_parameters_response,
)
from app.services.audit_outbox import Author
from app.services.model_parameters_service import ParametersChange
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission
from floorlight_observability import current_correlation_id

PERMISSION = "simulation_settings:manage"

router = APIRouter(
    prefix=f"{API_PREFIX}/model-parameters",
    tags=["Paramètres de simulation"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

CHANGE_RESPONSES: dict[int | str, dict[str, Any]] = {
    **VALIDATION_RESPONSES,
    **NOT_FOUND_RESPONSES,
    status.HTTP_409_CONFLICT: {
        "model": ProblemDetail,
        "description": "Les paramètres ont changé depuis leur lecture",
    },
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Paramètres qui ne sont pas ceux du modèle, ou hors de leurs bornes",
    },
}

SymbolPath = Annotated[str, Path(pattern=SYMBOL_PATTERN.pattern, description="Symbole, ex. KO")]
CurrencyPath = Annotated[str, Path(pattern=r"^[A-Z]{3}$", description="Devise, ex. USD")]


@router.get(
    "",
    operation_id="getModelParameters",
    summary="Paramètres des modèles de prix de chaque instrument et des courbes des taux",
    response_model=ModelParametersResponse,
)
def get_model_parameters(manager: ModelParametersManager) -> ModelParametersResponse:
    return to_model_parameters_response(manager.current())


@router.put(
    "/instruments/{symbol}",
    operation_id="updateInstrumentParameters",
    summary="Régler le modèle de prix d'un instrument (suivi dans la seconde, audité)",
    response_model=InstrumentParametersResponse,
    responses=CHANGE_RESPONSES,
)
def update_instrument_parameters(
    symbol: SymbolPath,
    update: ParametersUpdate,
    manager: ModelParametersManager,
    user: CurrentUser,
    clock: Clock,
) -> InstrumentParametersResponse:
    change = ParametersChange(update.values(), update.version)
    author = Author(user, current_correlation_id(), clock())
    return to_instrument_response(manager.update_instrument(symbol, change, author))


@router.put(
    "/curves/{currency}",
    operation_id="updateCurveParameters",
    summary="Régler la courbe des taux d'une devise (suivi dans la seconde, audité)",
    response_model=CurveParametersResponse,
    responses=CHANGE_RESPONSES,
)
def update_curve_parameters(
    currency: CurrencyPath,
    update: ParametersUpdate,
    manager: ModelParametersManager,
    user: CurrentUser,
    clock: Clock,
) -> CurveParametersResponse:
    change = ParametersChange(update.values(), update.version)
    author = Author(user, current_correlation_id(), clock())
    return to_curve_response(manager.update_curve(currency, change, author))
