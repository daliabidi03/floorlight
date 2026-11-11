"""Contrats du stress testing (ST-00, ADR-037)."""

from datetime import datetime
from typing import Any, Literal, Self
from uuid import UUID

from pydantic import ConfigDict, Field, computed_field, model_validator

from app.domain.bank_panel import BASE_YEAR, BankType, indicator_label, projection_years
from app.domain.scenario_ranking import RankedScenario
from app.domain.stress_outcome import HeatRow, Zone
from app.domain.stress_scenarios import (
    MAX_HORIZON_YEARS,
    SHOCK_BOUNDS,
    SHOCK_LABELS,
    SHOCK_UNITS,
    Scenario,
    ShockVariable,
)
from app.schemas.banks import CamelModel

METHOD = (
    f"Bilan statique : sans choc, chaque indicateur garde sa valeur de fin {BASE_YEAR}. Les "
    "sensibilités de "
    "crédit sont estimées sur 24 ans de banques américaines (FDIC, Banque mondiale), faute "
    "d'historique assez long en Tunisie : elles donnent un ordre de grandeur, pas une prévision."
)


ATTRIBUTION_METHOD = (
    "Valeur de Shapley exacte : le scénario est rejoué avec chaque combinaison de chocs. "
    "Les barres s'additionnent pour redonner la baisse de la solvabilité. Elles expliquent ce "
    "calcul et ses hypothèses, pas le sort d'une vraie banque."
)
GAP_METHOD = (
    "Valeur de Shapley exacte : à même taille de bilan, chaque groupe de postes passe d'une banque "
    "à l'autre, dans toutes les combinaisons. Les barres s'additionnent pour redonner l'écart."
)
MODEL_METHOD = (
    "Chaque modèle apprend sur 400 banques américaines jusqu'en 2006, puis prédit 2007 à 2010, "
    "qu'il n'a jamais vues. La chaîne de calcul garde la régression : une forêt ou un réseau peut "
    "améliorer une banque quand le choc grandit, et aucun ne se transpose à des ratios tunisiens."
)


class ShockResponse(CamelModel):
    variable: str
    label: str
    values: list[float] = Field(description="L'écart de chaque année à la trajectoire de base")


class ScenarioResponse(CamelModel):
    code: str = Field(examples=["RECESSION"])
    kind: str = Field(
        description="PREDEFINED, HISTORICAL, CUSTOM, MONTE_CARLO ou REVERSE",
        examples=["PREDEFINED"],
    )
    name: str
    description: str
    horizon: int
    years: list[int] = Field(
        description="L'année de chaque écart (EXT-70) : celle qui suit les bilans de départ, puis "
        "les suivantes",
        examples=[[2025, 2026, 2027]],
    )
    shocks: list[ShockResponse]


class ShockInput(CamelModel):
    variable: ShockVariable
    values: list[float] = Field(min_length=1, max_length=MAX_HORIZON_YEARS)


class ScenarioRequest(CamelModel):
    name: str = Field(min_length=3, max_length=80)
    description: str = Field(default="", max_length=300)
    horizon: int = Field(ge=1, le=MAX_HORIZON_YEARS)
    shocks: list[ShockInput] = Field(min_length=1, max_length=len(ShockVariable))


class ShockBoundsResponse(CamelModel):
    variable: ShockVariable
    label: str
    minimum: float
    maximum: float
    unit: str = Field(examples=["points"])
    years: list[int] = Field(
        description="Les années qu'un écart peut couvrir (EXT-70)", examples=[[2025, 2026, 2027]]
    )


class ScenarioGenerationRequest(CamelModel):
    bank_code: str = Field(max_length=40)
    kind: Literal["MONTE_CARLO", "REVERSE"]
    threshold: float | None = Field(
        default=None, gt=0, lt=0.5, description="Le seuil de solvabilité visé, pour REVERSE"
    )


class RankedScenarioResponse(CamelModel):
    code: str
    name: str
    severity: float = Field(description="Points de solvabilité perdus au plus bas")
    plausibility: float = Field(description="Indice de 0 à 100, ce n'est pas une probabilité")
    weight: float = Field(description="Sévérité pondérée par la plausibilité")
    consequence: str


class HeatCellResponse(CamelModel):
    code: str
    label: str
    worst: float = Field(description="L'indicateur au plus mal sur tout le scénario")
    change: float = Field(description="Son écart à la valeur de départ (fin d'année des bilans)")
    zone: Zone


class HeatRowResponse(CamelModel):
    code: str
    name: str
    cells: list[HeatCellResponse]


class ContributionResponse(CamelModel):
    code: str
    label: str
    points: float = Field(description="Effet sur la solvabilité, en points : négatif, elle baisse")


class ChannelLossResponse(CamelModel):
    code: str
    label: str
    amount: float = Field(description="En millions de dinars, sur toute la durée du scénario")
    share: float
    indicator: str


class BankExplanationResponse(CamelModel):
    bank_code: str
    bank_name: str
    solvency_points: float
    contributions: list[ContributionResponse]
    drivers_answer: str
    channels: list[ChannelLossResponse]
    channels_answer: str


class PanelBankResponse(CamelModel):
    code: str
    name: str
    solvency_points: float


class StressExplanationsResponse(CamelModel):
    banks: list[BankExplanationResponse]
    panel: list[PanelBankResponse]
    method: str = ATTRIBUTION_METHOD


class BankGapResponse(CamelModel):
    first_name: str
    second_name: str
    first_points: float
    second_points: float
    contributions: list[ContributionResponse]
    answer: str
    method: str = GAP_METHOD


class StressTestRequest(CamelModel):
    bank_codes: list[str] = Field(min_length=1, max_length=8)
    scenario_codes: list[str] = Field(
        min_length=1, max_length=4, description="Plusieurs scénarios s'additionnent"
    )


class IndicatorPathResponse(CamelModel):
    code: str
    label: str
    start: float = Field(description="Valeur de départ (fin d'année des bilans)")
    values: list[float] = Field(description="Une valeur par année du scénario")
    zones: list[Zone]


# Une réponse donne toujours ses champs, valeur par défaut comprise : le contrat les dit présents
OUTPUT_CONFIG = ConfigDict(
    **CamelModel.model_config, json_schema_serialization_defaults_required=True
)


class BankResultResponse(CamelModel):
    model_config = OUTPUT_CONFIG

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
        description="Le rang de l'année où la solvabilité passe sous le minimum (1 : la "
        "première) ; rien si elle tient"
    )
    breach_year: int | None = Field(
        default=None,
        description="La vraie année où la solvabilité passe sous le minimum (EXT-70) ; rien si "
        "elle tient",
    )
    worst_zone: Zone


class StressRunSummaryResponse(CamelModel):
    model_config = OUTPUT_CONFIG

    id: UUID
    scenario_code: str
    scenario_name: str
    computed_at: datetime
    horizon: int
    # Un résultat enregistré avant le 11/11/2026 n'a pas d'année de départ : c'était fin 2024
    base_year: int = Field(
        default=BASE_YEAR, description="Les bilans de départ, en fin d'année (EXT-70)"
    )

    @computed_field(description="La vraie année de chaque pas du scénario (EXT-70)")  # type: ignore[prop-decorator]
    @property
    def years(self) -> list[int]:
        return projection_years(self.horizon, self.base_year)


class StressRunResponse(StressRunSummaryResponse):
    scenario_description: str
    shocks: list[ShockResponse]
    banks: list[BankResultResponse]
    gdp_sensitivity: float
    unemployment_sensitivity: float
    rate_sensitivity: float
    method: str = METHOD

    @model_validator(mode="after")
    def _breach_years(self) -> Self:
        """La vraie année de rupture de chaque banque, depuis son rang (EXT-70)."""
        for bank in self.banks:
            if bank.years_before_breach is not None:
                bank.breach_year = self.base_year + bank.years_before_breach
        return self


class ModelScoresResponse(CamelModel):
    family: str = Field(examples=["RANDOM_FOREST"])
    label: str
    rmse: float
    mae: float
    r2: float


class FactorImportanceResponse(CamelModel):
    feature: str
    label: str
    importance: float = Field(description="Moyenne des |SHAP| sur la forêt aléatoire")


class TargetComparisonResponse(CamelModel):
    target: str
    label: str
    scores: list[ModelScoresResponse] = Field(description="Du meilleur au moins bon")
    best_family: str
    beats_reference: bool
    importance: list[FactorImportanceResponse]


class ModelComparisonResponse(CamelModel):
    id: UUID
    computed_at: datetime
    train_rows: int
    test_rows: int
    last_training_year: int
    last_test_year: int
    seed: int
    mlflow_run_id: str
    targets: list[TargetComparisonResponse]
    method: str = MODEL_METHOD


class LatestComparisonResponse(CamelModel):
    comparison: ModelComparisonResponse | None


def to_latest_comparison(content: dict[str, Any] | None) -> LatestComparisonResponse:
    if content is None:
        return LatestComparisonResponse(comparison=None)
    return LatestComparisonResponse(
        comparison=ModelComparisonResponse.model_validate(content, by_name=True)
    )


def to_scenario_response(kind: str, scenario: Scenario) -> ScenarioResponse:
    return ScenarioResponse(
        code=scenario.code,
        kind=kind,
        name=scenario.name,
        description=scenario.description,
        horizon=scenario.horizon,
        years=projection_years(scenario.horizon),
        shocks=[
            ShockResponse(variable=variable.value, label=SHOCK_LABELS[variable], values=list(path))
            for variable, path in scenario.shocks.items()
        ],
    )


def shock_bounds() -> list[ShockBoundsResponse]:
    return [
        ShockBoundsResponse(
            variable=variable,
            label=SHOCK_LABELS[variable],
            minimum=bounds[0],
            maximum=bounds[1],
            unit=SHOCK_UNITS[variable],
            years=projection_years(MAX_HORIZON_YEARS),
        )
        for variable, bounds in SHOCK_BOUNDS.items()
    ]


def to_heat_row(row: HeatRow, bank_type: BankType) -> HeatRowResponse:
    return HeatRowResponse(
        code=row.code,
        name=row.name,
        cells=[
            HeatCellResponse(
                code=cell.code.value,
                label=indicator_label(cell.code, bank_type),
                worst=cell.worst,
                change=cell.change,
                zone=cell.zone,
            )
            for cell in row.cells
        ],
    )


def to_ranked_response(ranked: RankedScenario) -> RankedScenarioResponse:
    return RankedScenarioResponse(
        code=ranked.code,
        name=ranked.name,
        severity=ranked.severity,
        plausibility=ranked.plausibility,
        weight=ranked.weight,
        consequence=ranked.consequence,
    )


def to_run_response(content: dict[str, Any]) -> StressRunResponse:
    return StressRunResponse.model_validate(content, by_name=True)


def to_run_summary(content: dict[str, Any]) -> StressRunSummaryResponse:
    return StressRunSummaryResponse.model_validate(content, by_name=True)
