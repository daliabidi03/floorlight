"""Contrats du stress testing (ST-00, ADR-037)."""

from datetime import datetime
from typing import Any, Literal, Self
from uuid import UUID

from pydantic import ConfigDict, Field, computed_field, model_validator

from app.domain.bank_panel import (
    BASE_YEAR,
    BankType,
    indicator_label,
    profile_note,
    projection_years,
)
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
from app.domain.stress_severity import SEVERITY_LEVELS, Severity, with_severity
from app.schemas.banks import CamelModel
from app.services.publication_repository import Publication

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
    unit: str = Field(description="« % » pour une variation relative, « points » sinon")
    values: list[float] = Field(description="L'écart de chaque année à la trajectoire de base")

    @model_validator(mode="before")
    @classmethod
    def _unit_of_a_stored_result(cls, data: object) -> object:
        """Un résultat enregistré avant le 18/11/2026 n'a pas d'unité : celle de sa variable."""
        if isinstance(data, dict) and "unit" not in data and data.get("variable") in SHOCK_UNITS:
            return {**data, "unit": SHOCK_UNITS[ShockVariable(data["variable"])]}
        return data


class SeverityShocksResponse(CamelModel):
    severity: Severity
    label: str = Field(examples=["Sévère"])
    factor: float = Field(description="Les chocs du scénario multipliés par ce facteur")
    supervisory_analogue: str
    justification: str
    shocks: list[ShockResponse]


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
    levels: list[SeverityShocksResponse] = Field(
        default_factory=list,
        description="Les chocs du scénario à chaque niveau de sévérité, et pourquoi (EXT-135)",
    )
    derived_variables: list[ShockVariable] = Field(
        default_factory=list,
        description="Les variables déduites par les liens estimés, pas fixées par l'auteur "
        "(EXT-167)",
    )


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
    share_of_fall: float | None = Field(
        default=None,
        description="La part de la baisse de solvabilité qu'explique ce choc, en % (EXT-170)",
    )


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
    severity: Severity = Field(
        default=Severity.MODERATE,
        description="Faible, Modéré (le scénario tel qu'écrit) ou Sévère (EXT-135)",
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
    currency: str = Field(default="TND", description="Devise des montants : TND ou EUR")
    profile_note: str | None = Field(
        default=None,
        description="Banque fictive : « Banque fictive — démonstration » ou « Profil pédagogique "
        "(ancien) » (EXT-181) ; rien pour une vraie banque",
    )


class SeverityBankResponse(CamelModel):
    bank_code: str
    lowest_solvency: float
    lowest_liquidity: float
    capital_need: float = Field(description="Millions de dinars pour revenir au minimum")
    is_fragile: bool


class SeverityResultResponse(CamelModel):
    severity: Severity
    label: str
    factor: float
    supervisory_analogue: str
    justification: str
    shocks: list[ShockResponse]
    banks: list[SeverityBankResponse]


class BreakingPointResponse(CamelModel):
    bank_code: str
    threshold: float = Field(description="Le minimum de solvabilité visé (10 % de la BCT)")
    starting_solvency: float
    is_already_below: bool
    multiple: float | None = Field(
        description="Combien de fois le scénario joué fait passer sous le minimum ; rien si la "
        "banque résiste à 8 fois"
    )


class TornadoBarResponse(CamelModel):
    variable: str
    label: str
    standard_shock: float = Field(description="Le choc type, dans son sens défavorable")
    unit: str
    adverse_change: float = Field(description="Points de solvabilité au plus bas")
    favourable_change: float


class BankTornadoResponse(CamelModel):
    bank_code: str
    bars: list[TornadoBarResponse] = Field(description="De la variable qui pèse le plus à la moins")


class CreditYearResponse(CamelModel):
    year: int = Field(description="Le rang de l'année du scénario (1 : la première)")
    probability_of_default: float
    expected_loss: float = Field(description="Millions de dinars")
    return_period_years: float = Field(
        description="Une année aussi mauvaise, une fois tous les N ans"
    )


class CreditRiskResponse(CamelModel):
    bank_code: str
    through_the_cycle_pd: float
    loss_given_default: float
    correlation: float
    performing_exposure: float
    baseline_expected_loss: float
    regulatory_quantile_loss: float = Field(
        description="Perte dépassée une année sur 1 000 seulement (Vasicek, Bâle II)"
    )
    years: list[CreditYearResponse]


class LiquidityYearResponse(CamelModel):
    year: int
    lcr: float | None = Field(description="Rien si aucun LCR de départ n'est publié")
    loan_to_deposit: float


class BankLiquidityResponse(CamelModel):
    bank_code: str
    lcr_start: float | None = Field(
        description="LCR du secteur publié par la BCT (déc. 2025) ; rien pour une banque sans "
        "LCR publié"
    )
    loan_to_deposit_start: float
    years: list[LiquidityYearResponse]
    lowest_lcr: float | None
    highest_loan_to_deposit: float


class PeerPositionResponse(CamelModel):
    authority: str = Field(examples=["EBA"])
    scenario: str
    banks: int
    median_depletion: float = Field(description="Baisse médiane du CET1 au plus bas, en points")
    first_quartile: float
    third_quartile: float
    share_less_hit: float = Field(
        description="Part des banques publiées dont la baisse est plus faible"
    )


class BankPeersResponse(CamelModel):
    bank_code: str
    depletion: float = Field(description="Baisse de la solvabilité au plus bas, en points")
    positions: list[PeerPositionResponse]


class TestedBankResponse(CamelModel):
    """Une banque d'un test passé, en une ligne : pour la fiche de la banque (EXT-174)."""

    code: str
    name: str
    solvency_start: float = Field(description="Ratio de solvabilité de départ : 0,134 pour 13,4 %")
    solvency_lowest: float = Field(description="Ratio de solvabilité au plus bas")
    worst_zone: str
    profile_note: str | None = Field(default=None, description="Voir BankResultResponse")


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
    severity: Severity = Severity.MODERATE
    is_published: bool = Field(
        default=False, description="Publié pour tous en lecture seule (EXT-138)"
    )
    tested_banks: list[TestedBankResponse] = Field(
        default_factory=list, description="Les banques du test et leur solvabilité au plus bas"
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
    # Un test plus ancien (avant le 17/11/2026) n'a ni niveaux ni analyses : listes vides
    severity_levels: list[SeverityResultResponse] = Field(default_factory=list)
    breaking_points: list[BreakingPointResponse] = Field(default_factory=list)
    tornadoes: list[BankTornadoResponse] = Field(default_factory=list)
    credit: list[CreditRiskResponse] = Field(default_factory=list)
    liquidity: list[BankLiquidityResponse] = Field(default_factory=list)
    peers: list[BankPeersResponse] = Field(default_factory=list)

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


def _shock_responses(scenario: Scenario) -> list[ShockResponse]:
    return [
        ShockResponse(
            variable=variable.value,
            label=SHOCK_LABELS[variable],
            unit=SHOCK_UNITS[variable],
            values=list(path),
        )
        for variable, path in scenario.shocks.items()
    ]


def severity_shocks(scenario: Scenario) -> list[SeverityShocksResponse]:
    return [
        SeverityShocksResponse(
            severity=level.severity,
            label=level.label,
            factor=level.factor,
            supervisory_analogue=level.supervisory_analogue,
            justification=level.justification,
            shocks=_shock_responses(with_severity(scenario, level.severity)),
        )
        for level in SEVERITY_LEVELS.values()
    ]


def to_scenario_response(
    kind: str, scenario: Scenario, derived: frozenset[ShockVariable] = frozenset()
) -> ScenarioResponse:
    return ScenarioResponse(
        code=scenario.code,
        kind=kind,
        name=scenario.name,
        description=scenario.description,
        horizon=scenario.horizon,
        years=projection_years(scenario.horizon),
        shocks=_shock_responses(scenario),
        levels=severity_shocks(scenario),
        derived_variables=sorted(derived),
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
    response = StressRunResponse.model_validate(content, by_name=True)
    # L'étiquette se lit au moment de l'affichage : les tests déjà enregistrés la reçoivent aussi
    for bank in response.banks:
        bank.profile_note = profile_note(bank.bank_code, bank.origin)
    return response


SOLVENCY_CODE = "SOLVENCY_RATIO"


def _tested_banks(content: dict[str, Any]) -> list[TestedBankResponse]:
    tested = []
    for bank in content.get("banks", []):
        solvency = next(
            (line for line in bank["indicators"] if line["code"] == SOLVENCY_CODE), None
        )
        if solvency is None:
            continue
        tested.append(
            TestedBankResponse(
                code=bank["bank_code"],
                name=bank["bank_name"],
                solvency_start=solvency["start"],
                solvency_lowest=min([solvency["start"], *solvency["values"]]),
                worst_zone=bank["worst_zone"],
                profile_note=profile_note(bank["bank_code"], bank.get("origin", "")),
            )
        )
    return tested


def to_run_summary(content: dict[str, Any]) -> StressRunSummaryResponse:
    summary = StressRunSummaryResponse.model_validate(content, by_name=True)
    summary.tested_banks = _tested_banks(content)
    return summary


class PublicationRequest(CamelModel):
    title: str = Field(min_length=3, max_length=120, examples=["Récession sévère, fin 2024"])
    note: str = Field(default="", max_length=500)


class PublicationSummaryResponse(CamelModel):
    model_config = OUTPUT_CONFIG

    run_id: UUID
    title: str
    note: str
    published_at: datetime
    scenario_name: str
    severity: Severity
    banks: int
    fragile_banks: int = Field(description="Banques sous le minimum de solvabilité au plus bas")


class PublishedStressTestResponse(CamelModel):
    model_config = OUTPUT_CONFIG

    title: str
    note: str
    published_at: datetime
    run: StressRunResponse


class SupervisorySourceResponse(CamelModel):
    authority: str
    name: str
    url: str
    data_url: str
    licence: str
    retrieved_on: str
    selection: str
    measure: str


class SupervisoryResultResponse(CamelModel):
    authority: str
    exercise: str
    published_on: str
    scenario: str
    bank_name: str
    country: str
    identifier: str
    cet1_start: float
    cet1_end: float | None = Field(
        description="Fin du scénario ; rien si le superviseur ne la publie pas"
    )
    cet1_min: float
    minimum_origin: str = Field(description="PUBLISHED par le superviseur, ou COMPUTED ici")
    depletion: float = Field(description="Baisse du CET1 au plus bas, en points")


class SupervisoryResultsResponse(CamelModel):
    sources: list[SupervisorySourceResponse]
    results: list[SupervisoryResultResponse]


def to_publication_summary(publication: Publication) -> PublicationSummaryResponse:
    run = to_run_response(publication.content)
    return PublicationSummaryResponse(
        run_id=publication.run_id,
        title=publication.title,
        note=publication.note,
        published_at=publication.published_at,
        scenario_name=run.scenario_name,
        severity=run.severity,
        banks=len(run.banks),
        fragile_banks=sum(1 for bank in run.banks if bank.years_before_breach is not None),
    )


def to_published(publication: Publication) -> PublishedStressTestResponse:
    run = to_run_response(publication.content)
    run.is_published = True
    return PublishedStressTestResponse(
        title=publication.title,
        note=publication.note,
        published_at=publication.published_at,
        run=run,
    )
