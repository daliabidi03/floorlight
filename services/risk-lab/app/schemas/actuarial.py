"""Les échanges du module d'actuariat (ACT-00 à ACT-04, ADR-038)."""

from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import Field

from app.domain.insurance_product import (
    BRANCH_LABELS,
    InsuranceBranch,
    InsuranceProduct,
    ProductTerms,
)
from app.domain.margins import MarginLine
from app.ml.claim_models import CLAIM_ALGORITHM_LABELS, ClaimAlgorithm
from app.ml.pricing_models import ALGORITHM_LABELS, VARIABLES, Algorithm, VariableKind
from app.ml.reserving import TRIANGLES, TriangleCode
from app.schemas.banks import CamelModel
from app.services.claim_service import EXPLANATION_METHOD as CLAIM_EXPLANATION_METHOD
from app.services.claim_service import ClaimProbability
from app.services.insurance_data import (
    CURRENCY,
    FULL_POLICY_COUNT,
    RETRIEVED_ON,
    SOURCE_LICENCE,
    SOURCE_NAME,
    SOURCE_URL,
    TREATMENTS,
    PortfolioSummary,
    load_policies,
)
from app.services.margin_service import SEGMENT_LABELS, MarginReport, Segment
from app.services.pricing_service import EXPLANATION_METHOD, Contract, Quote, choices_of

MAX_COVERAGES = 10
MAX_LOADING = Decimal("0.8")
DISCLAIMER = "Simulation éducative — pas un conseil en investissement."
MAX_RUIN_CONTRACTS = 20_000
MAX_RUIN_YEARS = 5
MAX_RUIN_SIMULATIONS = 5_000
RESERVING_METHOD = (
    "Chain-Ladder complète le triangle avec les rapports observés. Mack mesure son incertitude. "
    "Bornhuetter-Ferguson mêle le triangle et un a priori. L'apprentissage, optionnel, apprend le "
    "rapport suivant. Le rétro-test cache la dernière diagonale et juge chaque méthode dessus."
)
RUIN_METHOD = (
    "Nombre de sinistres selon une loi de Poisson, coût selon une loi lognormale, franchise et "
    "plafond du produit appliqués à chaque sinistre. La ruine se constate en fin d'année."
)
StudyTab = Literal["pricing", "claims", "reserving", "ruin"]
PRICING_METHOD = (
    "Appris sur 80 % des contrats, jugé sur les 20 % mis de côté, tirés au hasard : le jeu n'a pas "
    "de dates. La référence fait payer la même prime à tous."
)
CLAIM_METHOD = (
    "Appris sur 80 % des contrats, jugé sur les 20 % mis de côté. La référence annonce la même "
    "probabilité à tous. L'exposition entre dans le modèle : la probabilité vaut pour une année."
)
MARGIN_METHOD = (
    "Sur les 20 000 contrats mis de côté, ramenés à leur exposition. La simulation change le tarif "
    "ou la franchise, à portefeuille égal : elle ne suppose aucun client perdu ou gagné."
)
NUMBER_BOUNDS = {
    "driver_age": (18, 100),
    "bonus_malus": (50, 230),
    "vehicle_age": (0, 100),
    "vehicle_power": (4, 15),
    "density": (1, 27_000),
}
# Découpage de l'INSEE d'avant 2016, celui du jeu ; les marques sont anonymisées par le jeu
REGION_LABELS = {
    "R11": "Île-de-France",
    "R21": "Champagne-Ardenne",
    "R22": "Picardie",
    "R23": "Haute-Normandie",
    "R24": "Centre",
    "R25": "Basse-Normandie",
    "R26": "Bourgogne",
    "R31": "Nord-Pas-de-Calais",
    "R41": "Lorraine",
    "R42": "Alsace",
    "R43": "Franche-Comté",
    "R52": "Pays de la Loire",
    "R53": "Bretagne",
    "R54": "Poitou-Charentes",
    "R72": "Aquitaine",
    "R73": "Midi-Pyrénées",
    "R74": "Limousin",
    "R82": "Rhône-Alpes",
    "R83": "Auvergne",
    "R91": "Languedoc-Roussillon",
    "R93": "Provence-Alpes-Côte d'Azur",
    "R94": "Corse",
}
CHOICE_LABELS = {
    "region": REGION_LABELS,
    "fuel": {"Regular": "Essence", "Diesel": "Diesel"},
    "area": {
        "A": "A, la plus rurale",
        "B": "B",
        "C": "C",
        "D": "D",
        "E": "E",
        "F": "F, la plus urbaine",
    },
}


class ProductRequest(CamelModel):
    name: str = Field(min_length=3, max_length=80)
    branch: InsuranceBranch
    coverages: list[str] = Field(min_length=1, max_length=MAX_COVERAGES)
    deductible: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    coverage_limit: Decimal | None = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    expense_loading: Decimal = Field(ge=0, le=MAX_LOADING, decimal_places=4)
    profit_loading: Decimal = Field(ge=0, le=MAX_LOADING, decimal_places=4)
    currency: Literal["EUR", "USD", "TND"]

    def to_terms(self) -> ProductTerms:
        return ProductTerms(
            name=self.name,
            branch=self.branch,
            coverages=self.coverages,
            deductible=self.deductible,
            coverage_limit=self.coverage_limit,
            expense_loading=self.expense_loading,
            profit_loading=self.profit_loading,
            currency=self.currency,
        )


class ProductResponse(ProductRequest):
    id: UUID
    branch_label: str
    is_archived: bool


class ProductStatusRequest(CamelModel):
    is_archived: bool


class InsuranceDatasetResponse(CamelModel):
    name: str
    url: str
    licence: str
    retrieved_on: str
    currency: str
    full_policy_count: int
    treatments: list[str]
    policy_count: int
    exposure_years: float
    claim_count: int
    claim_amount: float
    claim_frequency: float
    mean_claim_cost: float
    pure_premium: float
    cost_variation: float


def to_product_response(product: InsuranceProduct) -> ProductResponse:
    terms = product.terms
    return ProductResponse(
        id=product.id,
        name=terms.name,
        branch=terms.branch,
        branch_label=BRANCH_LABELS[terms.branch],
        coverages=terms.coverages,
        deductible=terms.deductible,
        coverage_limit=terms.coverage_limit,
        expense_loading=terms.expense_loading,
        profit_loading=terms.profit_loading,
        currency=terms.currency,
        is_archived=product.is_archived,
    )


def to_dataset_response(summary: PortfolioSummary) -> InsuranceDatasetResponse:
    return InsuranceDatasetResponse(
        name=SOURCE_NAME,
        url=SOURCE_URL,
        licence=SOURCE_LICENCE,
        retrieved_on=RETRIEVED_ON,
        currency=CURRENCY,
        full_policy_count=FULL_POLICY_COUNT,
        treatments=list(TREATMENTS),
        policy_count=summary.policy_count,
        exposure_years=summary.exposure_years,
        claim_count=summary.claim_count,
        claim_amount=summary.claim_amount,
        claim_frequency=summary.claim_frequency,
        mean_claim_cost=summary.mean_claim_cost,
        pure_premium=summary.pure_premium,
        cost_variation=summary.cost_variation,
    )


class PricingModelRequest(CamelModel):
    name: str = Field(min_length=3, max_length=80)
    algorithm: Algorithm
    variables: list[str] = Field(min_length=1, max_length=len(VARIABLES))


class ContractRequest(CamelModel):
    driver_age: int = Field(ge=18, le=100)
    bonus_malus: int = Field(ge=50, le=230)
    vehicle_age: int = Field(ge=0, le=100)
    vehicle_power: int = Field(ge=4, le=15)
    density: int = Field(ge=1, le=27_000)
    area: str = Field(max_length=2)
    fuel: str = Field(max_length=10)
    vehicle_brand: str = Field(max_length=4)
    region: str = Field(max_length=4)

    def to_contract(self) -> Contract:
        return Contract(**self.model_dump(by_alias=False))


class QuoteRequest(CamelModel):
    product_id: UUID
    contract: ContractRequest


class VariableOptionResponse(CamelModel):
    value: str
    label: str


class PricingVariableResponse(CamelModel):
    code: str
    label: str
    minimum: int | None
    maximum: int | None
    options: list[VariableOptionResponse]


class PricingMeasuresResponse(CamelModel):
    premium_deviance: float
    frequency_deviance: float | None
    cost_deviance: float | None
    gini: float
    predicted_to_observed: float
    exposure_shares: list[float]
    claim_shares: list[float]


class VariableWeightResponse(CamelModel):
    code: str
    label: str
    weight: float


class PricingModelResponse(CamelModel):
    id: UUID
    name: str
    algorithm: Algorithm
    algorithm_label: str
    variables: list[VariableOptionResponse]
    measures: PricingMeasuresResponse
    reference: PricingMeasuresResponse
    importance: list[VariableWeightResponse]
    spread: float = Field(description="Demi-écart typique entre réapprentissages, en part du tarif")
    train_rows: int
    test_rows: int
    seed: int
    mlflow_run_id: str
    created_at: datetime
    method: str = PRICING_METHOD


class QuoteContributionResponse(CamelModel):
    code: str
    label: str
    value_text: str
    contribution: float


class QuoteExplanationResponse(CamelModel):
    sentence: str
    method: str
    base_value: float
    output: float
    contributions: list[QuoteContributionResponse]
    importance: list[VariableWeightResponse]
    check_weights: list[VariableWeightResponse]


class QuoteResponse(CamelModel):
    model_id: UUID
    model_name: str
    model_created_at: datetime
    product_name: str
    currency: str
    frequency: float | None
    mean_cost: float | None
    model_premium: float
    coverage_share: float
    pure_premium: Decimal
    commercial_premium: Decimal
    low_premium: Decimal
    high_premium: Decimal
    expense_loading: Decimal
    profit_loading: Decimal
    explanation: QuoteExplanationResponse
    disclaimer: str


def _option_label(name: str, value: str) -> str:
    return CHOICE_LABELS.get(name, {}).get(value, value)


def _measures(measures: dict[str, Any]) -> PricingMeasuresResponse:
    lorenz = measures["lorenz"]
    return PricingMeasuresResponse(
        premium_deviance=measures["premium_deviance"],
        frequency_deviance=measures["frequency_deviance"],
        cost_deviance=measures["cost_deviance"],
        gini=measures["gini"],
        predicted_to_observed=measures["predicted_to_observed"],
        exposure_shares=lorenz["exposure_shares"],
        claim_shares=lorenz["claim_shares"],
    )


def _weights(weights: dict[str, float]) -> list[VariableWeightResponse]:
    ordered = sorted(weights.items(), key=lambda item: -abs(item[1]))
    return [
        VariableWeightResponse(code=name, label=VARIABLES[name].label, weight=weight)
        for name, weight in ordered
    ]


def to_pricing_model(row: dict[str, Any]) -> PricingModelResponse:
    content = row["content"]
    algorithm = Algorithm(row["algorithm"])
    return PricingModelResponse(
        id=row["id"],
        name=row["name"],
        algorithm=algorithm,
        algorithm_label=ALGORITHM_LABELS[algorithm],
        variables=[
            VariableOptionResponse(value=name, label=VARIABLES[name].label)
            for name in content["variables"]
        ],
        measures=_measures(content["measures"]),
        reference=_measures(content["reference"]),
        importance=_weights(content["importance"]),
        spread=content["spread"],
        train_rows=content["train_rows"],
        test_rows=content["test_rows"],
        seed=content["seed"],
        mlflow_run_id=row["mlflow_run_id"],
        created_at=row["created_at"],
    )


def to_quote_response(quote: Quote) -> QuoteResponse:
    explanation = quote.explanation
    return QuoteResponse(
        model_id=quote.model_id,
        model_name=quote.model_name,
        model_created_at=quote.model_created_at,
        product_name=quote.product_name,
        currency=quote.currency,
        frequency=quote.frequency,
        mean_cost=quote.mean_cost,
        model_premium=quote.model_premium,
        coverage_share=quote.coverage_share,
        pure_premium=Decimal(quote.pure_premium),
        commercial_premium=Decimal(quote.commercial_premium),
        low_premium=Decimal(quote.low_premium),
        high_premium=Decimal(quote.high_premium),
        expense_loading=Decimal(quote.expense_loading),
        profit_loading=Decimal(quote.profit_loading),
        disclaimer=DISCLAIMER,
        explanation=QuoteExplanationResponse(
            sentence=explanation.sentence,
            method=EXPLANATION_METHOD,
            base_value=explanation.base_value,
            output=explanation.output,
            contributions=[
                QuoteContributionResponse(
                    code=code,
                    label=VARIABLES[code].label,
                    value_text=_option_label(code, value),
                    contribution=contribution,
                )
                for code, value, contribution in explanation.contributions
            ],
            importance=_weights(explanation.importance),
            check_weights=_weights(explanation.check_weights),
        ),
    )


def pricing_variables() -> list[PricingVariableResponse]:
    policies = load_policies()
    variables = []
    for code, variable in VARIABLES.items():
        is_choice = variable.kind is VariableKind.CHOICE
        minimum, maximum = NUMBER_BOUNDS.get(code, (None, None))
        variables.append(
            PricingVariableResponse(
                code=code,
                label=variable.label,
                minimum=minimum,
                maximum=maximum,
                options=[
                    VariableOptionResponse(value=value, label=_option_label(code, value))
                    for value in (choices_of(policies, code) if is_choice else [])
                ],
            )
        )
    return variables


class MarginLineResponse(CamelModel):
    exposure: float
    premiums: float
    expected_claims: float
    observed_claims: float
    margin: float
    loss_ratio: float
    observed_ratio: float


class SegmentMarginResponse(CamelModel):
    value: str
    label: str
    current: MarginLineResponse
    simulated: MarginLineResponse


class MarginReportResponse(CamelModel):
    product_name: str
    model_name: str
    currency: str
    segment_label: str
    current_deductible: float
    current: MarginLineResponse
    simulated: MarginLineResponse
    segments: list[SegmentMarginResponse]
    method: str = MARGIN_METHOD


def _margin_line(line: MarginLine) -> MarginLineResponse:
    return MarginLineResponse(
        exposure=line.exposure,
        premiums=line.premiums,
        expected_claims=line.expected_claims,
        observed_claims=line.observed_claims,
        margin=line.margin,
        loss_ratio=line.loss_ratio,
        observed_ratio=line.observed_ratio,
    )


def to_margin_report(report: MarginReport, segment: Segment) -> MarginReportResponse:
    return MarginReportResponse(
        product_name=report.product_name,
        model_name=report.model_name,
        currency=report.currency,
        segment_label=SEGMENT_LABELS[segment],
        current_deductible=report.current_deductible,
        current=_margin_line(report.current),
        simulated=_margin_line(report.simulated),
        segments=[
            SegmentMarginResponse(
                value=item.value,
                label=_option_label(segment.value.lower(), item.value),
                current=_margin_line(item.current),
                simulated=_margin_line(item.simulated),
            )
            for item in report.segments
        ],
    )


class ClaimModelRequest(CamelModel):
    name: str = Field(min_length=3, max_length=80)
    algorithm: ClaimAlgorithm
    variables: list[str] = Field(min_length=1, max_length=len(VARIABLES))


class ClaimMeasuresResponse(CamelModel):
    auc: float
    brier: float
    log_loss: float
    claim_rate: float
    predicted: list[float]
    observed: list[float]


class ClaimModelResponse(CamelModel):
    id: UUID
    name: str
    algorithm: ClaimAlgorithm
    algorithm_label: str
    variables: list[VariableOptionResponse]
    measures: ClaimMeasuresResponse
    reference: ClaimMeasuresResponse
    importance: list[VariableWeightResponse]
    spread: float
    train_rows: int
    test_rows: int
    seed: int
    mlflow_run_id: str
    created_at: datetime
    method: str = CLAIM_METHOD


class ClaimProbabilityRequest(CamelModel):
    contract: ContractRequest


class ClaimProbabilityResponse(CamelModel):
    model_id: UUID
    model_name: str
    model_created_at: datetime
    probability: float
    low: float
    high: float
    explanation: QuoteExplanationResponse
    disclaimer: str


def _claim_measures(measures: dict[str, Any]) -> ClaimMeasuresResponse:
    calibration = measures["calibration"]
    return ClaimMeasuresResponse(
        auc=measures["auc"],
        brier=measures["brier"],
        log_loss=measures["log_loss"],
        claim_rate=measures["claim_rate"],
        predicted=calibration["predicted"],
        observed=calibration["observed"],
    )


def to_claim_model(row: dict[str, Any]) -> ClaimModelResponse:
    content = row["content"]
    algorithm = ClaimAlgorithm(row["algorithm"])
    return ClaimModelResponse(
        id=row["id"],
        name=row["name"],
        algorithm=algorithm,
        algorithm_label=CLAIM_ALGORITHM_LABELS[algorithm],
        variables=[
            VariableOptionResponse(value=name, label=VARIABLES[name].label)
            for name in content["variables"]
        ],
        measures=_claim_measures(content["measures"]),
        reference=_claim_measures(content["reference"]),
        importance=_weights(content["importance"]),
        spread=content["spread"],
        train_rows=content["train_rows"],
        test_rows=content["test_rows"],
        seed=content["seed"],
        mlflow_run_id=row["mlflow_run_id"],
        created_at=row["created_at"],
    )


def to_claim_probability(result: ClaimProbability) -> ClaimProbabilityResponse:
    return ClaimProbabilityResponse(
        model_id=result.model_id,
        model_name=result.model_name,
        model_created_at=result.model_created_at,
        probability=result.probability,
        low=result.low,
        high=result.high,
        disclaimer=DISCLAIMER,
        explanation=QuoteExplanationResponse(
            sentence=result.sentence,
            method=CLAIM_EXPLANATION_METHOD,
            base_value=result.base_rate,
            output=result.probability,
            contributions=[
                QuoteContributionResponse(
                    code=code,
                    label=VARIABLES[code].label,
                    value_text=_option_label(code, value),
                    contribution=contribution,
                )
                for code, value, contribution in result.contributions
            ],
            importance=_weights(result.importance),
            check_weights=_weights(result.check_weights),
        ),
    )


class TriangleResponse(CamelModel):
    code: TriangleCode
    name: str
    description: str
    source: str
    is_synthetic: bool


class ReservingRequest(CamelModel):
    triangle_code: TriangleCode
    a_priori: float | None = Field(default=None, gt=0, le=1e12)


class ReservingLineResponse(CamelModel):
    origin: str
    latest: float
    ultimate: float
    reserve: float
    mack_error: float
    ferguson_reserve: float
    boosted_reserve: float


class ReservingStudyResponse(CamelModel):
    id: UUID
    created_at: datetime
    triangle_code: TriangleCode
    triangle_name: str
    description: str
    source: str
    is_synthetic: bool
    origins: list[str]
    ages: list[int]
    values: list[list[float | None]]
    factors: list[float]
    cumulative_factors: list[float]
    a_priori: float
    is_a_priori_given: bool
    lines: list[ReservingLineResponse]
    total_reserve: float
    total_mack_error: float
    total_ferguson: float
    total_boosted: float
    actual_diagonal: float
    ladder_diagonal: float
    ferguson_diagonal: float
    boosted_diagonal: float
    method: str = RESERVING_METHOD


class RuinRequest(CamelModel):
    product_id: UUID
    contracts: int = Field(ge=100, le=MAX_RUIN_CONTRACTS)
    frequency: float = Field(gt=0, le=1)
    mean_cost: float = Field(gt=0, le=1e7)
    cost_variation: float = Field(gt=0, le=30)
    premium: float = Field(gt=0, le=1e6)
    capital: float = Field(ge=0, le=1e11)
    years: int = Field(ge=1, le=MAX_RUIN_YEARS)
    simulations: int = Field(default=5_000, ge=500, le=MAX_RUIN_SIMULATIONS)


class RuinAssumptionsResponse(CamelModel):
    contracts: int
    frequency: float
    mean_cost: float
    cost_variation: float
    deductible: float
    limit: float | None
    premium: float
    expense_loading: float
    capital: float
    years: int
    simulations: int


class HistogramBarResponse(CamelModel):
    low: float
    high: float
    share: float


class SurplusYearResponse(CamelModel):
    year: int
    low: float
    median: float
    high: float


class RuinResultResponse(CamelModel):
    ruin_probability: float
    ruin_low: float
    ruin_high: float
    mean_claims: float
    expected_claims: float
    claims_deviation: float
    claims_tail: float
    net_premium: float
    histogram: list[HistogramBarResponse]
    surplus: list[SurplusYearResponse]


class RuinStudyResponse(CamelModel):
    id: UUID
    created_at: datetime
    product_name: str
    currency: str
    assumptions: RuinAssumptionsResponse
    result: RuinResultResponse
    seed: int
    method: str = RUIN_METHOD


class StudySummaryResponse(CamelModel):
    id: UUID
    tab: StudyTab
    kind_label: str
    name: str
    created_at: datetime


def triangles() -> list[TriangleResponse]:
    return [
        TriangleResponse(
            code=code,
            name=info.name,
            description=info.description,
            source=info.source,
            is_synthetic=info.is_synthetic,
        )
        for code, info in TRIANGLES.items()
    ]


def to_reserving_study(row: dict[str, Any]) -> ReservingStudyResponse:
    return ReservingStudyResponse(id=row["id"], created_at=row["created_at"], **row["content"])


def to_ruin_study(row: dict[str, Any]) -> RuinStudyResponse:
    return RuinStudyResponse(id=row["id"], created_at=row["created_at"], **row["content"])


def study_summary(row: dict[str, Any], tab: StudyTab, kind_label: str) -> StudySummaryResponse:
    return StudySummaryResponse(
        id=row["id"],
        tab=tab,
        kind_label=kind_label,
        name=row["name"],
        created_at=row["created_at"],
    )


class ActuarialStepResponse(CamelModel):
    title: str
    formula: str
    example: str = Field(description="L'étape chiffrée, calculée sur les vraies données du module")
    explanation: str = Field(description="Pourquoi ce choix")
    source: str


class ActuarialPathResponse(CamelModel):
    steps: list[ActuarialStepResponse]
