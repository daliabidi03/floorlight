"""Schémas du rapport de risque, demandé par core-api (RSK-02, UI-08, ADR-012 D13).

La composition arrive en texte décimal (montants, CLAUDE.md §9) ; les indicateurs repartent en
nombres : ce sont des estimations statistiques (rendements, volatilité, VaR), que core-api arrondit
aux décimales de la devise avant de les afficher.
"""

from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import Field

from app.domain.allocation import AllocationDimension
from app.domain.diversification import DiversificationLevel
from app.domain.engine_settings import MarketMode
from app.domain.instrument import AssetClass
from app.domain.macro import Zone
from app.domain.value_at_risk import VarMethod
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.risk_service import (
    HoldingInput,
    LossLine,
    PositionRisk,
    RiskReport,
    RiskRequest,
    RiskStatus,
)

MAX_HOLDINGS = 200

Amount = Annotated[Decimal, Field(ge=0, max_digits=24, decimal_places=10)]


class RiskHoldingRequest(CamelModel):
    symbol: str = Field(examples=["AAPL"])
    quantity: Annotated[Decimal, Field(gt=0, max_digits=24, decimal_places=10)]
    value: Amount = Field(description="Valeur du moment, dans la devise du portefeuille")


AS_OF_DESCRIPTION = (
    "Jour rejoué, pour les clients de démonstration (ADR-017) : seules les clôtures d'avant ce "
    "jour comptent, jamais l'avenir. Absent : toutes les clôtures connues."
)


class RiskReportRequest(CamelModel):
    reference_currency: str = Field(pattern=r"^[A-Z]{3}$", examples=["USD"])
    cash: Amount = Field(description="Liquidités, dans la devise du portefeuille")
    holdings: list[RiskHoldingRequest] = Field(max_length=MAX_HOLDINGS)
    as_of: date | None = Field(default=None, description=AS_OF_DESCRIPTION)

    def to_request(self) -> RiskRequest:
        return RiskRequest(
            reference_currency=self.reference_currency,
            cash=self.cash,
            holdings=[
                HoldingInput(holding.symbol, holding.quantity, holding.value)
                for holding in self.holdings
            ],
            as_of=self.as_of,
        )


class CompositionRequest(CamelModel):
    """Une composition : liquidités et positions, dans la devise du portefeuille."""

    cash: Amount = Field(description="Liquidités, dans la devise du portefeuille")
    holdings: list[RiskHoldingRequest] = Field(max_length=MAX_HOLDINGS)


class RiskCompareRequest(CamelModel):
    """Le portefeuille avant et après un ordre envisagé (RSK-01, vue « avant / après »)."""

    reference_currency: str = Field(pattern=r"^[A-Z]{3}$", examples=["USD"])
    before: CompositionRequest
    after: CompositionRequest
    as_of: date | None = Field(default=None, description=AS_OF_DESCRIPTION)

    def requests(self) -> tuple[RiskRequest, RiskRequest]:
        return (
            _risk_request(self.reference_currency, self.before, self.as_of),
            _risk_request(self.reference_currency, self.after, self.as_of),
        )


# Veille du marché (ADR-012 D17) : un lot de core-api, avec de la marge
MAX_BATCH_PORTFOLIOS = 50


class PortfolioCompositionRequest(CompositionRequest):
    """Un portefeuille d'un lot : sa devise, ses liquidités et ses positions."""

    reference_currency: str = Field(pattern=r"^[A-Z]{3}$", examples=["USD"])


class RiskBatchRequest(CamelModel):
    """Plusieurs portefeuilles à la fois, le même jour : leurs historiques sont lus ensemble."""

    portfolios: list[PortfolioCompositionRequest] = Field(
        min_length=1, max_length=MAX_BATCH_PORTFOLIOS
    )
    as_of: date | None = Field(default=None, description=AS_OF_DESCRIPTION)

    def requests(self) -> list[RiskRequest]:
        return [
            _risk_request(portfolio.reference_currency, portfolio, self.as_of)
            for portfolio in self.portfolios
        ]


def _risk_request(
    currency: str, composition: CompositionRequest, as_of: date | None
) -> RiskRequest:
    return RiskRequest(
        reference_currency=currency,
        cash=composition.cash,
        holdings=[
            HoldingInput(holding.symbol, holding.quantity, holding.value)
            for holding in composition.holdings
        ],
        as_of=as_of,
    )


class LossResponse(CamelModel):
    method: VarMethod
    value_at_risk: float = Field(description="Perte positive, dans la devise du portefeuille")
    value_at_risk_ratio: float = Field(description="Même perte, en part de la valeur totale")
    expected_shortfall: float = Field(description="Perte moyenne au-delà de la VaR")
    expected_shortfall_ratio: float


class PortfolioIndicatorsResponse(CamelModel):
    period_return: float = Field(description="Rendement simple sur la fenêtre")
    annualized_volatility: float | None
    sharpe_ratio: float | None
    sortino_ratio: float | None
    max_drawdown: float = Field(description="Positif : 0.25 = baisse de 25 % depuis un sommet")
    beta: float | None
    losses: list[LossResponse]


class ExposureResponse(CamelModel):
    total_value: float
    invested_value: float
    gross_exposure: float | None = Field(description="Σ |valeur des positions| / valeur totale")
    net_exposure: float | None = Field(description="Σ valeur des positions / valeur totale")
    herfindahl_index: float | None = Field(description="Concentration : Σ part², de 1/n à 1")
    effective_positions: float | None = Field(description="1 / indice de concentration")


class BondRiskResponse(CamelModel):
    yield_to_maturity: float
    macaulay_duration: float = Field(description="En années")
    modified_duration: float
    dv01: float = Field(description="Perte pour +1 point de base, devise du portefeuille")
    rate_shock_loss: float = Field(description="Perte pour +1 point de taux (100 points de base)")


class PositionRiskResponse(CamelModel):
    symbol: str
    asset_class: AssetClass
    value: float
    weight: float | None
    annualized_volatility: float | None
    value_at_risk: float | None = Field(description="VaR historique de la position seule")
    beta: float | None
    bond: BondRiskResponse | None
    sector: str | None = Field(default=None, description="Secteur GICS d'une action ; vide sinon")
    sector_label: str | None = None
    zone: str = Field(
        default="OTHER", description="Zone géographique (EXT-143), classement Floorlight"
    )
    zone_label: str = "Autre zone"


class AllocationLineResponse(CamelModel):
    key: str = Field(examples=["INFORMATION_TECHNOLOGY"])
    label: str = Field(examples=["Technologies de l'information"])
    weight: float = Field(description="Part de la valeur totale, liquidités comprises")


class AllocationGroupResponse(CamelModel):
    dimension: AllocationDimension
    lines: list[AllocationLineResponse] = Field(
        description="De la part la plus lourde à la plus légère"
    )


class CorrelationPairResponse(CamelModel):
    first: str
    second: str
    correlation: float


class BondSummaryResponse(CamelModel):
    value: float
    modified_duration: float = Field(description="Moyenne pondérée par la valeur")
    dv01: float
    rate_shock_loss: float


class DiversificationResponse(CamelModel):
    score: int = Field(description="De 0 à 100 (F-RSK-12)")
    level: DiversificationLevel
    effective_positions: float = Field(
        description="Positions de même taille équivalentes : 1 / HHI"
    )
    asset_classes: int = Field(description="Classes d'actifs détenues, de 1 à 4")
    average_correlation: float | None = Field(description="Moyenne des corrélations des paires")
    positions_points: float = Field(description="Sur 50")
    classes_points: float = Field(description="Sur 25")
    correlation_points: float = Field(description="Sur 25")


class LargestPositionResponse(CamelModel):
    symbol: str
    share_of_invested: float = Field(description="Part de la valeur investie, hors liquidités")


class BenchmarkResponse(CamelModel):
    symbol: str = Field(examples=["SPX"])
    name: str
    is_closest_available: bool = Field(
        description="Vrai : pas d'indice suivi dans la devise du portefeuille, le plus proche"
    )


class RiskFreeRateResponse(CamelModel):
    rate: float = Field(description="Taux annuel décimal : 0.0375 = 3,75 %")
    zone: Zone
    period: str = Field(examples=["2026-09"])
    source: str


class CorrelationsResponse(CamelModel):
    symbols: list[str]
    matrix: list[list[float | None]] = Field(description="Même ordre que `symbols`")


class RiskReportResponse(CamelModel):
    reference_currency: str
    status: RiskStatus
    confidence: float = Field(examples=[0.95])
    horizon_days: int = Field(examples=[1])
    observations: int = Field(description="Rendements journaliers utilisés")
    first_day: date | None
    last_day: date | None
    exposure: ExposureResponse
    portfolio: PortfolioIndicatorsResponse | None
    positions: list[PositionRiskResponse]
    correlations: CorrelationsResponse | None
    bonds: BondSummaryResponse | None
    diversification: DiversificationResponse | None
    largest_position: LargestPositionResponse | None
    benchmark: BenchmarkResponse
    risk_free_rate: RiskFreeRateResponse | None = Field(
        description="Aucun : pas de taux directeur suivi pour cette devise, taux nul"
    )
    market_mode: MarketMode
    sources: list[DataSourceResponse]
    has_synthetic_history: bool
    simulations: int = Field(description="Journées tirées pour la VaR Monte Carlo")
    seed: int = Field(description="Graine du tirage : même résultat à chaque calcul")
    allocations: list[AllocationGroupResponse] = Field(
        default_factory=list,
        description="Répartition par instrument, classe, secteur, zone et devise (EXT-143)",
    )
    diversification_ratio: float | None = Field(
        default=None,
        description="Somme des parts x volatilités sur la volatilité du portefeuille (F-RSK-15) ; "
        "1 : aucune diversification",
    )
    top_correlations: list[CorrelationPairResponse] = Field(
        default_factory=list, description="Les paires les plus corrélées (F-RSK-16)"
    )


class RiskCompareResponse(CamelModel):
    before: RiskReportResponse
    after: RiskReportResponse


class RiskBatchResponse(CamelModel):
    reports: list[RiskReportResponse] = Field(
        description="Un rapport par portefeuille, dans l'ordre de la demande"
    )


def to_risk_response(report: RiskReport) -> RiskReportResponse:
    portfolio = report.portfolio
    return RiskReportResponse(
        reference_currency=report.reference_currency,
        status=report.status,
        confidence=report.confidence,
        horizon_days=report.horizon_days,
        observations=report.observations,
        first_day=report.first_day,
        last_day=report.last_day,
        exposure=ExposureResponse.model_validate(report.exposure, from_attributes=True),
        portfolio=(
            None
            if portfolio is None
            else PortfolioIndicatorsResponse(
                period_return=portfolio.period_return,
                annualized_volatility=portfolio.annualized_volatility,
                sharpe_ratio=portfolio.sharpe_ratio,
                sortino_ratio=portfolio.sortino_ratio,
                max_drawdown=portfolio.max_drawdown,
                beta=portfolio.beta,
                losses=[_loss(line) for line in portfolio.losses],
            )
        ),
        positions=[_position(position) for position in report.positions],
        correlations=(
            None
            if report.correlations is None
            else CorrelationsResponse.model_validate(report.correlations, from_attributes=True)
        ),
        bonds=(
            None
            if report.bonds is None
            else BondSummaryResponse.model_validate(report.bonds, from_attributes=True)
        ),
        diversification=(
            None
            if report.diversification is None
            else DiversificationResponse.model_validate(
                report.diversification, from_attributes=True
            )
        ),
        largest_position=(
            None
            if report.largest_position is None
            else LargestPositionResponse.model_validate(
                report.largest_position, from_attributes=True
            )
        ),
        benchmark=BenchmarkResponse.model_validate(report.benchmark, from_attributes=True),
        risk_free_rate=(
            None
            if report.risk_free_rate is None
            else RiskFreeRateResponse.model_validate(report.risk_free_rate, from_attributes=True)
        ),
        market_mode=report.market_mode,
        sources=[to_source_response(source) for source in report.sources],
        has_synthetic_history=report.has_synthetic_history,
        simulations=report.simulations,
        seed=report.seed,
        allocations=[
            AllocationGroupResponse.model_validate(group, from_attributes=True)
            for group in report.allocations
        ],
        diversification_ratio=report.diversification_ratio,
        top_correlations=[
            CorrelationPairResponse.model_validate(pair, from_attributes=True)
            for pair in report.top_correlations
        ],
    )


def _loss(line: LossLine) -> LossResponse:
    return LossResponse.model_validate(line, from_attributes=True)


def _position(position: PositionRisk) -> PositionRiskResponse:
    return PositionRiskResponse(
        symbol=position.symbol,
        asset_class=position.asset_class,
        value=position.value,
        weight=position.weight,
        annualized_volatility=position.annualized_volatility,
        value_at_risk=position.value_at_risk,
        beta=position.beta,
        sector=position.sector,
        sector_label=position.sector_label,
        zone=position.zone,
        zone_label=position.zone_label,
        bond=(
            None
            if position.bond is None
            else BondRiskResponse.model_validate(position.bond, from_attributes=True)
        ),
    )
