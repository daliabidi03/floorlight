"""Contrats des recommandations de portefeuille (IA-PRD-02, ADR-028 D12)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from pydantic import Field

from app.domain.portfolio_recommendation import CURRENT, EQUAL_WEIGHT, MARKOWITZ_ML, RISK_PARITY
from app.schemas.trend import DISCLAIMER, CamelModel

METHOD_LABELS = {
    CURRENT: "Répartition actuelle",
    EQUAL_WEIGHT: "Parts égales (référence)",
    RISK_PARITY: "Parité de risque",
    MARKOWITZ_ML: "Markowitz, rendements du modèle",
}
METHOD_DESCRIPTIONS = {
    RISK_PARITY: "Chaque ligne apporte le même risque. Elle n'a pas besoin de prédire les cours.",
    MARKOWITZ_ML: (
        "Le meilleur rendement attendu par le score des actifs, moins le coût de son risque. "
        "Une ligne pèse au plus 40 %."
    ),
}
METHOD_NOTE = (
    "Covariance sur un an de rendements quotidiens, rétrécie (Ledoit-Wolf), dans la devise de "
    "cotation de chaque ligne : le risque de change n'est pas compté. Les liquidités restent à "
    "part"
)


class PortfolioRecommendationRequest(CamelModel):
    portfolio_id: UUID


class AllocationResponse(CamelModel):
    method: str = Field(examples=["RISK_PARITY"])
    label: str
    expected_return: float | None = Field(description="Rendement annuel attendu, sans modèle vide")
    volatility: float = Field(description="Volatilité annuelle")


class ProposedLineResponse(CamelModel):
    symbol: str
    current_weight: float
    target_weight: float
    current_risk_share: float
    target_risk_share: float
    expected_return: float | None
    sentence: str


class ProposalResponse(CamelModel):
    allocation: AllocationResponse
    description: str
    lines: list[ProposedLineResponse]


class PastResultResponse(CamelModel):
    method: str
    label: str
    total_return: float = Field(description="Rendement simple sur toute la période testée")
    annual_volatility: float
    max_drawdown: float = Field(description="Plus forte baisse, nombre positif = perte")


class PortfolioRecommendationResponse(CamelModel):
    id: UUID
    portfolio_id: UUID
    reference_currency: str
    invested_value: Decimal
    is_valuation_complete: bool
    current: AllocationResponse
    equal_weight: AllocationResponse
    proposals: list[ProposalResponse]
    past_results: list[PastResultResponse]
    past_sessions: int
    first_day: date
    last_day: date
    return_model_version: int | None
    return_model_beats_baseline: bool | None
    has_synthetic_days: bool
    computed_at: datetime
    method_note: str
    disclaimer: str


class LatestRecommendationResponse(CamelModel):
    recommendation: PortfolioRecommendationResponse | None


def _allocation(content: dict[str, Any]) -> dict[str, Any]:
    return {**content, "label": METHOD_LABELS[content["method"]]}


def _proposal(content: dict[str, Any]) -> dict[str, Any]:
    method = content["allocation"]["method"]
    return {
        "allocation": _allocation(content["allocation"]),
        "description": METHOD_DESCRIPTIONS[method],
        "lines": content["lines"],
    }


def to_latest_response(content: dict[str, Any] | None) -> LatestRecommendationResponse:
    if content is None:
        return LatestRecommendationResponse(recommendation=None)
    return LatestRecommendationResponse(
        recommendation=PortfolioRecommendationResponse.model_validate(
            {
                **content,
                "current": _allocation(content["current"]),
                "equal_weight": _allocation(content["equal_weight"]),
                "proposals": [_proposal(item) for item in content["proposals"]],
                "past_results": [
                    {**item, "label": METHOD_LABELS[item["method"]]}
                    for item in content["past_results"]
                ],
                "method_note": METHOD_NOTE,
                "disclaimer": DISCLAIMER,
            }
        )
    )
