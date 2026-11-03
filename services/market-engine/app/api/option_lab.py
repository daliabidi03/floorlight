"""Routes du laboratoire des stratégies avancées : options et couverture (FOR-04 ; ADR-024).

Réservées à la permission `academy:learn` : ce sont des simulateurs de l'Académie. Les calculs
sont rapides (quelques millisecondes) et n'enregistrent rien : ils répondent tout de suite, sans
job.
"""

from typing import Any

from fastapi import APIRouter, Depends, status

from app.api.dependencies import HedgeLab, OptionLab
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.hedge_lab import HedgeEvaluationResponse, HedgeRequest, to_hedge_response
from app.schemas.option_lab import (
    OptionStrategyEvaluationResponse,
    OptionStrategyRequest,
    OptionStrategyShapeResponse,
    to_evaluation_response,
    to_shape_response,
)
from floorlight_auth import PERMISSION_RESPONSES, ProblemDetail, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stratégies avancées"],
    dependencies=[Depends(require_permission("academy:learn"))],
    responses=PERMISSION_RESPONSES,
)

RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Sous-jacent qui n'est pas une action, aucun cours, historique trop court "
        "sans volatilité saisie, aucun taux publié sans taux saisi, prix d'exercice incohérents",
    },
}


@router.get(
    "/option-strategies",
    operation_id="listOptionStrategies",
    summary="Les stratégies d'options du laboratoire et leurs prix d'exercice par défaut",
    response_model=list[OptionStrategyShapeResponse],
)
def list_option_strategies(option_lab: OptionLab) -> list[OptionStrategyShapeResponse]:
    return [to_shape_response(shape) for shape in option_lab.strategies()]


@router.post(
    "/option-strategies/evaluate",
    operation_id="evaluateOptionStrategy",
    summary="Prix de Black-Scholes, sensibilités et gain ou perte d'une stratégie d'options",
    response_model=OptionStrategyEvaluationResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def evaluate_option_strategy(
    request: OptionStrategyRequest, option_lab: OptionLab
) -> OptionStrategyEvaluationResponse:
    return to_evaluation_response(option_lab.evaluate(request.to_request()))


HEDGE_RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Indice, même instrument deux fois, devises différentes, historique commun "
        "trop court ou sans mouvement",
    },
}


@router.post(
    "/hedges/evaluate",
    operation_id="evaluateHedge",
    summary="Couverture de variance minimale : estimée sur une moitié de l'année, vérifiée sur "
    "l'autre",
    response_model=HedgeEvaluationResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **HEDGE_RULES},
)
def evaluate_hedge(request: HedgeRequest, hedge_lab: HedgeLab) -> HedgeEvaluationResponse:
    return to_hedge_response(hedge_lab.evaluate(request.to_request()))
