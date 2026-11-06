"""Contrats du stress testing (ST-00, ADR-037)."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import Field

from app.domain.stress_outcome import Zone
from app.domain.stress_scenarios import PREDEFINED_SCENARIOS, SHOCK_LABELS, Scenario
from app.schemas.banks import CamelModel

METHOD = (
    "Bilan statique : sans choc, chaque indicateur garde sa valeur de 2024. Les sensibilités de "
    "crédit sont estimées sur 24 ans de banques américaines (FDIC, Banque mondiale), faute "
    "d'historique assez long en Tunisie : elles donnent un ordre de grandeur, pas une prévision."
)


class ShockResponse(CamelModel):
    variable: str
    label: str
    values: list[float] = Field(description="L'écart de chaque année à la trajectoire de base")


class ScenarioResponse(CamelModel):
    code: str = Field(examples=["RECESSION"])
    name: str
    description: str
    horizon: int
    shocks: list[ShockResponse]


class StressTestRequest(CamelModel):
    bank_codes: list[str] = Field(min_length=1, max_length=8)
    scenario_code: str = Field(max_length=40)


class IndicatorPathResponse(CamelModel):
    code: str
    label: str
    start: float = Field(description="Valeur de 2024")
    values: list[float] = Field(description="Une valeur par année du scénario")
    zones: list[Zone]


class BankResultResponse(CamelModel):
    bank_code: str
    bank_name: str
    bank_type: str
    origin: str
    indicators: list[IndicatorPathResponse]
    credit_losses: float = Field(description="Millions de dinars, à la charge de la banque")
    market_losses: float
    revenue_losses: float
    absorbed_by_depositors: float = Field(
        description="Pertes prises par les titulaires de dépôts participatifs"
    )
    equity_impact: float
    capital_need: float
    resilience_score: float = Field(description="De 0 à 100 ; 100 : la solvabilité ne bouge pas")
    years_before_breach: int | None = Field(
        description="L'année où la solvabilité passe sous le minimum ; rien si elle tient"
    )
    worst_zone: Zone


class StressRunSummaryResponse(CamelModel):
    id: UUID
    scenario_code: str
    scenario_name: str
    computed_at: datetime
    horizon: int


class StressRunResponse(StressRunSummaryResponse):
    scenario_description: str
    shocks: list[ShockResponse]
    banks: list[BankResultResponse]
    gdp_sensitivity: float
    unemployment_sensitivity: float
    rate_sensitivity: float
    method: str = METHOD


def to_scenario_response(scenario: Scenario) -> ScenarioResponse:
    return ScenarioResponse(
        code=scenario.code,
        name=scenario.name,
        description=scenario.description,
        horizon=scenario.horizon,
        shocks=[
            ShockResponse(variable=variable.value, label=SHOCK_LABELS[variable], values=list(path))
            for variable, path in scenario.shocks.items()
        ],
    )


def predefined_scenarios() -> list[ScenarioResponse]:
    return [to_scenario_response(scenario) for scenario in PREDEFINED_SCENARIOS]


def to_run_response(content: dict[str, Any]) -> StressRunResponse:
    return StressRunResponse.model_validate(content, by_name=True)


def to_run_summary(content: dict[str, Any]) -> StressRunSummaryResponse:
    return StressRunSummaryResponse.model_validate(content, by_name=True)
