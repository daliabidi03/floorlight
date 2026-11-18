"""Rapport de risque d'un portefeuille, calculé pour core-api (RSK-02, UI-08, ADR-012 D13).

core-api envoie la composition du portefeuille (liquidités, et pour chaque position sa quantité et
sa valeur du moment dans la devise du portefeuille) ; le moteur, qui tient l'historique, renvoie
les indicateurs. Calcul pur, sans rien enregistrer : il sert aussi à la vue « avant / après »
d'un ordre.

Indicateurs du portefeuille tel qu'il est aujourd'hui sur les 252 dernières séances communes
(simulation historique, F-RSK-01), au niveau de confiance de 95 % et à l'horizon d'un jour.
"""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum

import numpy as np

from app.domain.allocation import (
    AllocationGroup,
    AllocationItem,
    CorrelationPair,
    allocations,
    diversification_ratio,
    exposure_currency,
    top_correlations,
)
from app.domain.bond_pricing import (
    BASIS_POINT,
    FixedRateBond,
    macaulay_duration,
    modified_duration,
    yield_to_maturity,
)
from app.domain.diversification import (
    Diversification,
    average_correlation,
    diversification_score,
)
from app.domain.engine_settings import MarketMode
from app.domain.geographic_zones import ZONE_LABELS, GeographicZone, zone_of
from app.domain.instrument import AssetClass, Instrument
from app.domain.macro import MacroIndicatorKind, MacroObservation, Zone
from app.domain.portfolio_history import align, holding_values, in_reference_currency
from app.domain.risk_metrics import (
    annualized_volatility,
    beta,
    correlation_matrix,
    herfindahl_index,
    max_drawdown,
    period_return,
    sharpe_ratio,
    simple_returns,
    sortino_ratio,
)
from app.domain.sector_taxonomy import SECTOR_LABELS
from app.domain.value_at_risk import (
    DEFAULT_CONFIDENCE,
    HORIZON_DAYS,
    MONTE_CARLO_SEED,
    MONTE_CARLO_SIMULATIONS,
    LossEstimate,
    VarMethod,
    historical_loss,
    monte_carlo_loss,
    parametric_loss,
)
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.macro_repository import MacroRepository
from app.services.risk_history import RiskHistoryLoader
from app.services.simulation_repository import SimulationRepository

RISK_WINDOW_RETURNS = 252
MIN_RISK_OBSERVATIONS = 60
RATE_SHOCK = 0.01  # +1 point de taux (100 points de base)
SYNTHETIC_SOURCE = "SYNTHETIC"

# Indice de référence (ADR-012 D3) : celui de la devise, sinon le plus proche (dit à l'écran)
BENCHMARK_OF_CURRENCY = {"USD": "SPX", "EUR": "SX5E", "TND": "TUNINDEX"}
CLOSEST_BENCHMARK = {"GBP": "SX5E", "CHF": "SX5E", "JPY": "SPX"}
# Taux sans risque : taux directeur de la banque centrale de la devise du portefeuille
POLICY_RATE_ZONE = {
    "USD": Zone.US,
    "EUR": Zone.EUROZONE,
    "GBP": Zone.UNITED_KINGDOM,
    "JPY": Zone.JAPAN,
    "CHF": Zone.SWITZERLAND,
}


class RiskStatus(StrEnum):
    COMPLETE = "COMPLETE"
    NO_POSITION = "NO_POSITION"
    HISTORY_TOO_SHORT = "HISTORY_TOO_SHORT"


@dataclass(frozen=True, slots=True)
class HoldingInput:
    symbol: str
    quantity: Decimal
    value: Decimal


@dataclass(frozen=True, slots=True)
class RiskRequest:
    reference_currency: str
    cash: Decimal
    holdings: list[HoldingInput]
    # Rejeu des clients de démonstration (ADR-017) : seules les clôtures d'avant ce jour comptent
    as_of: date | None = None


@dataclass(frozen=True, slots=True)
class LossLine:
    method: VarMethod
    value_at_risk: float
    value_at_risk_ratio: float
    expected_shortfall: float
    expected_shortfall_ratio: float


@dataclass(frozen=True, slots=True)
class PortfolioIndicators:
    period_return: float
    annualized_volatility: float | None
    sharpe_ratio: float | None
    sortino_ratio: float | None
    max_drawdown: float
    beta: float | None
    losses: list[LossLine]


@dataclass(frozen=True, slots=True)
class Exposure:
    total_value: float
    invested_value: float
    gross_exposure: float | None
    net_exposure: float | None
    herfindahl_index: float | None
    effective_positions: float | None


@dataclass(frozen=True, slots=True)
class BondRisk:
    yield_to_maturity: float
    macaulay_duration: float
    modified_duration: float
    dv01: float
    rate_shock_loss: float


@dataclass(frozen=True, slots=True)
class PositionRisk:
    symbol: str
    asset_class: AssetClass
    value: float
    weight: float | None
    annualized_volatility: float | None
    value_at_risk: float | None
    beta: float | None
    bond: BondRisk | None
    # Secteur (actions seulement) et zone géographique (EXT-143, ADR-090)
    sector: str | None = None
    sector_label: str | None = None
    zone: str = GeographicZone.OTHER.value
    zone_label: str = ZONE_LABELS[GeographicZone.OTHER]


@dataclass(frozen=True, slots=True)
class BondSummary:
    value: float
    modified_duration: float
    dv01: float
    rate_shock_loss: float


@dataclass(frozen=True, slots=True)
class Benchmark:
    symbol: str
    name: str
    is_closest_available: bool


@dataclass(frozen=True, slots=True)
class RiskFreeRate:
    rate: float
    zone: Zone
    period: str
    source: str


@dataclass(frozen=True, slots=True)
class Correlations:
    symbols: list[str]
    matrix: list[list[float | None]]


@dataclass(frozen=True, slots=True)
class LargestPosition:
    """La position la plus lourde, en part de la valeur investie (hors liquidités)."""

    symbol: str
    share_of_invested: float


@dataclass(frozen=True, slots=True)
class RiskReport:
    reference_currency: str
    status: RiskStatus
    confidence: float
    horizon_days: int
    observations: int
    first_day: date | None
    last_day: date | None
    exposure: Exposure
    portfolio: PortfolioIndicators | None
    positions: list[PositionRisk]
    correlations: Correlations | None
    bonds: BondSummary | None
    diversification: Diversification | None
    largest_position: LargestPosition | None
    benchmark: Benchmark
    risk_free_rate: RiskFreeRate | None
    market_mode: MarketMode
    sources: list[DataSource]
    has_synthetic_history: bool
    simulations: int
    seed: int
    # La diversification vue de près (EXT-143) : répartitions, ratio, paires les plus corrélées
    allocations: list[AllocationGroup] = field(default_factory=list)
    diversification_ratio: float | None = None
    top_correlations: list[CorrelationPair] = field(default_factory=list)


def benchmark_for(reference_currency: str, catalogue: CatalogueRepository) -> Benchmark:
    """L'indice de la devise du portefeuille, sinon le plus proche disponible (ADR-012 D3)."""
    own = BENCHMARK_OF_CURRENCY.get(reference_currency)
    symbol = own or CLOSEST_BENCHMARK.get(reference_currency, BENCHMARK_OF_CURRENCY["USD"])
    index = catalogue.find_instrument(symbol)
    if index is None:
        raise InstrumentNotFoundError(symbol)
    return Benchmark(symbol=symbol, name=index.name, is_closest_available=own is None)


class RiskService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        histories: RiskHistoryLoader,
        macro: MacroRepository,
        data_sources: DataSourceRepository,
        simulation: SimulationRepository,
        market_time: Callable[[], datetime],
    ) -> None:
        self.catalogue = catalogue
        self.histories = histories
        self.macro = macro
        self.data_sources = data_sources
        self.simulation = simulation
        self.market_time = market_time
        # Lus une fois par service, c'est-à-dire par requête : un lot ne les relit pas
        self.instruments: dict[str, Instrument] = {}
        self.benchmarks: dict[str, Benchmark] = {}
        self.risk_free_rates: dict[str, RiskFreeRate | None] = {}
        self.rate_sources: dict[str, list[DataSource]] = {}
        self.mode: MarketMode | None = None

    def report_all(self, requests: list[RiskRequest]) -> list[RiskReport]:
        """Plusieurs portefeuilles du même jour (veille du marché, ADR-012 D17) : les clôtures de
        tous sont lues en une seule requête, puis chaque rapport est calculé comme `report`."""
        days = {request.as_of for request in requests}
        if len(days) > 1:
            raise ValueError("un lot ne mêle pas plusieurs jours rejoués")
        for day in days:
            self.histories.limit_to(day)
        self.histories.preload(
            symbol
            for request in requests
            if request.holdings
            for symbol in self._history_symbols(request)
        )
        return [self.report(request) for request in requests]

    def report(self, request: RiskRequest) -> RiskReport:
        self.histories.limit_to(request.as_of)
        instruments = [self._instrument(holding.symbol) for holding in request.holdings]
        values = np.array([float(holding.value) for holding in request.holdings], dtype=np.float64)
        total = float(request.cash) + float(values.sum())
        benchmark = self._benchmark(request.reference_currency)
        risk_free = self._risk_free_rate(request.reference_currency)
        exposure = _exposure(values, total)
        if not request.holdings:
            return self._report(request, RiskStatus.NO_POSITION, exposure, benchmark, risk_free)
        self.histories.preload(self._history_symbols(request))
        bond_lines = [
            self._bond_risk(instrument, float(value))
            for instrument, value in zip(instruments, values, strict=True)
        ]
        classes = [instrument.asset_class.value for instrument in instruments]
        largest = _largest_position(instruments, values)

        series = [
            in_reference_currency(
                self.histories.closes_of(instrument.symbol),
                self.histories.exchange_rates(instrument.currency, request.reference_currency),
            )
            for instrument in instruments
        ]
        history = align([*series, self.histories.closes_of(benchmark.symbol)], RISK_WINDOW_RETURNS)
        observations = max(len(history.days) - 1, 0)
        positions_without_history = [
            _position(instrument, float(value), total, None, None, bond)
            for instrument, value, bond in zip(instruments, values, bond_lines, strict=True)
        ]
        if observations < MIN_RISK_OBSERVATIONS:
            return self._report(
                request,
                RiskStatus.HISTORY_TOO_SHORT,
                exposure,
                benchmark,
                risk_free,
                observations=observations,
                positions=positions_without_history,
                bonds=_bond_summary(values, bond_lines),
                diversification=diversification_score(list(values), classes, None),
                largest_position=largest,
                allocation_groups=self._allocations(request, instruments, values),
            )

        prices = history.prices[:, : len(instruments)]
        benchmark_returns = simple_returns(history.prices[:, -1])
        instrument_returns = np.column_stack(
            [simple_returns(prices[:, column]) for column in range(len(instruments))]
        )
        portfolio_values = float(request.cash) + holding_values(prices, values).sum(axis=1)
        portfolio_returns = simple_returns(portfolio_values)
        rate = risk_free.rate if risk_free is not None else 0.0
        indicators = PortfolioIndicators(
            period_return=period_return(portfolio_values),
            annualized_volatility=annualized_volatility(portfolio_returns),
            sharpe_ratio=sharpe_ratio(portfolio_returns, rate),
            sortino_ratio=sortino_ratio(portfolio_returns, rate),
            max_drawdown=max_drawdown(portfolio_values),
            beta=beta(portfolio_returns, benchmark_returns),
            losses=[
                _loss_line(VarMethod.HISTORICAL, historical_loss(portfolio_returns), total),
                _loss_line(VarMethod.PARAMETRIC, parametric_loss(portfolio_returns), total),
                _amount_line(
                    VarMethod.MONTE_CARLO, monte_carlo_loss(instrument_returns, values), total
                ),
            ],
        )
        positions = [
            _position(
                instrument,
                float(values[column]),
                total,
                instrument_returns[:, column],
                benchmark_returns,
                bond_lines[column],
            )
            for column, instrument in enumerate(instruments)
        ]
        symbols = [instrument.symbol for instrument in instruments]
        matrix = correlation_matrix(instrument_returns) if len(symbols) > 1 else None
        mean_correlation = None if matrix is None else average_correlation(matrix)
        return self._report(
            request,
            RiskStatus.COMPLETE,
            exposure,
            benchmark,
            risk_free,
            observations=observations,
            first_day=history.days[0],
            last_day=history.days[-1],
            indicators=indicators,
            positions=positions,
            correlations=None if matrix is None else Correlations(symbols, matrix),
            bonds=_bond_summary(values, bond_lines),
            diversification=diversification_score(list(values), classes, mean_correlation),
            largest_position=largest,
            allocation_groups=self._allocations(request, instruments, values),
            ratio=diversification_ratio(list(values), instrument_returns),
            pairs=[] if matrix is None else top_correlations(symbols, matrix),
        )

    def _report(
        self,
        request: RiskRequest,
        status: RiskStatus,
        exposure: Exposure,
        benchmark: Benchmark,
        risk_free: RiskFreeRate | None,
        *,
        observations: int = 0,
        first_day: date | None = None,
        last_day: date | None = None,
        indicators: PortfolioIndicators | None = None,
        positions: list[PositionRisk] | None = None,
        correlations: Correlations | None = None,
        bonds: BondSummary | None = None,
        diversification: Diversification | None = None,
        largest_position: LargestPosition | None = None,
        allocation_groups: list[AllocationGroup] | None = None,
        ratio: float | None = None,
        pairs: list[CorrelationPair] | None = None,
    ) -> RiskReport:
        used = self._history_symbols(request) if request.holdings else []
        history_sources = self.histories.sources(used)
        cited = {source.code: source for source in history_sources}
        if risk_free is not None:
            for source in self._cited_sources(risk_free.source):
                cited[source.code] = source
        is_synthetic = any(source.code == SYNTHETIC_SOURCE for source in history_sources)
        return RiskReport(
            reference_currency=request.reference_currency,
            status=status,
            confidence=DEFAULT_CONFIDENCE,
            horizon_days=HORIZON_DAYS,
            observations=observations,
            first_day=first_day,
            last_day=last_day,
            exposure=exposure,
            portfolio=indicators,
            positions=positions or [],
            correlations=correlations,
            bonds=bonds,
            diversification=diversification,
            largest_position=largest_position,
            benchmark=benchmark,
            risk_free_rate=risk_free,
            market_mode=self._market_mode(),
            sources=sorted(cited.values(), key=lambda source: source.code),
            has_synthetic_history=is_synthetic,
            simulations=MONTE_CARLO_SIMULATIONS,
            seed=MONTE_CARLO_SEED,
            allocations=allocation_groups or [],
            diversification_ratio=ratio,
            top_correlations=pairs or [],
        )

    def _allocations(
        self, request: RiskRequest, instruments: list[Instrument], values: np.ndarray
    ) -> list[AllocationGroup]:
        """F-RSK-14 : chaque position vue par sa classe, son secteur, sa zone et sa devise."""
        items = [
            AllocationItem(
                symbol=instrument.symbol,
                value=float(value),
                asset_class=(
                    instrument.asset_class.value,
                    ASSET_CLASS_LABELS[instrument.asset_class],
                ),
                sector=_sector_key(instrument),
                zone=_zone_key(instrument),
                currency=exposure_currency(
                    instrument.symbol,
                    instrument.asset_class is AssetClass.FOREX,
                    instrument.currency,
                ),
            )
            for instrument, value in zip(instruments, values, strict=True)
        ]
        return allocations(items, float(request.cash), request.reference_currency)

    def _market_mode(self) -> MarketMode:
        if self.mode is None:
            self.mode = self.simulation.engine_settings().mode
        return self.mode

    def _cited_sources(self, code: str) -> list[DataSource]:
        if code not in self.rate_sources:
            self.rate_sources[code] = self.data_sources.find_all([code])
        return self.rate_sources[code]

    def _history_symbols(self, request: RiskRequest) -> list[str]:
        """Séries à lire : les instruments détenus, l'indice de référence et les paires de change
        qui convertissent chaque devise détenue dans celle du portefeuille."""
        instruments = [self._instrument(holding.symbol) for holding in request.holdings]
        currency = request.reference_currency
        return [
            *(instrument.symbol for instrument in instruments),
            self._benchmark(currency).symbol,
            *(
                pair
                for held in {instrument.currency for instrument in instruments}
                for pair in self.histories.exchange_symbols(held, currency)
            ),
        ]

    def _instrument(self, symbol: str) -> Instrument:
        known = self.instruments.get(symbol)
        if known is not None:
            return known
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        self.instruments[symbol] = instrument
        return instrument

    def _benchmark(self, reference_currency: str) -> Benchmark:
        if reference_currency not in self.benchmarks:
            self.benchmarks[reference_currency] = benchmark_for(reference_currency, self.catalogue)
        return self.benchmarks[reference_currency]

    def _risk_free_rate(self, reference_currency: str) -> RiskFreeRate | None:
        if reference_currency in self.risk_free_rates:
            return self.risk_free_rates[reference_currency]
        zone = POLICY_RATE_ZONE.get(reference_currency)
        latest = (
            None if zone is None else self.macro.latest_of(zone, MacroIndicatorKind.POLICY_RATE)
        )
        rate = None if latest is None else _risk_free(latest)
        self.risk_free_rates[reference_currency] = rate
        return rate

    def _bond_risk(self, instrument: Instrument, value: float) -> BondRisk | None:
        """Duration et sensibilité d'une obligation au dernier cours (F-RSK-10) ; aucune si le cours
        ne donne pas de rendement possible ou si l'obligation est échue."""
        if instrument.asset_class is not AssetClass.BOND:
            return None
        closes = self.histories.closes_of(instrument.symbol)
        if not closes:
            return None
        bond = FixedRateBond.from_attributes(instrument.attributes)
        settlement = self.market_time().date()
        try:
            annual_yield = yield_to_maturity(bond, settlement, closes[max(closes)])
        except ValueError:
            return None
        modified = modified_duration(bond, settlement, annual_yield)
        return BondRisk(
            yield_to_maturity=annual_yield,
            macaulay_duration=macaulay_duration(bond, settlement, annual_yield),
            modified_duration=modified,
            dv01=modified * value * BASIS_POINT,
            rate_shock_loss=modified * value * RATE_SHOCK,
        )


def _risk_free(observation: MacroObservation) -> RiskFreeRate:
    return RiskFreeRate(
        rate=observation.value,
        zone=observation.zone,
        period=observation.period,
        source=observation.source,
    )


def _exposure(values: np.ndarray, total: float) -> Exposure:
    """Exposition (part de la valeur engagée sur les marchés) et concentration (F-RSK-08)."""
    invested = float(values.sum())
    index = herfindahl_index([float(value) for value in values])
    has_total = total > 0
    return Exposure(
        total_value=total,
        invested_value=invested,
        gross_exposure=float(np.abs(values).sum()) / total if has_total else None,
        net_exposure=invested / total if has_total else None,
        herfindahl_index=index,
        effective_positions=1 / index if index else None,
    )


def _loss_line(method: VarMethod, ratio: LossEstimate, total: float) -> LossLine:
    """Pertes lues sur des rendements (part de la valeur) : montant = part x valeur totale."""
    return LossLine(
        method=method,
        value_at_risk=ratio.value_at_risk * total,
        value_at_risk_ratio=ratio.value_at_risk,
        expected_shortfall=ratio.expected_shortfall * total,
        expected_shortfall_ratio=ratio.expected_shortfall,
    )


def _amount_line(method: VarMethod, amount: LossEstimate, total: float) -> LossLine:
    """Pertes simulées en montant : part = montant / valeur totale."""
    return LossLine(
        method=method,
        value_at_risk=amount.value_at_risk,
        value_at_risk_ratio=amount.value_at_risk / total,
        expected_shortfall=amount.expected_shortfall,
        expected_shortfall_ratio=amount.expected_shortfall / total,
    )


def _position(
    instrument: Instrument,
    value: float,
    total: float,
    returns: np.ndarray | None,
    benchmark_returns: np.ndarray | None,
    bond: BondRisk | None,
) -> PositionRisk:
    """Une position ; sans historique commun suffisant, seuls sa part et son risque de taux."""
    weight = value / total if total > 0 else None
    sector, sector_label = _sector_key(instrument)
    zone, zone_label = _zone_key(instrument)
    is_equity = instrument.sector is not None
    if returns is None or benchmark_returns is None:
        return PositionRisk(
            symbol=instrument.symbol,
            asset_class=instrument.asset_class,
            value=value,
            weight=weight,
            annualized_volatility=None,
            value_at_risk=None,
            beta=None,
            bond=bond,
            sector=sector if is_equity else None,
            sector_label=sector_label if is_equity else None,
            zone=zone,
            zone_label=zone_label,
        )
    return PositionRisk(
        symbol=instrument.symbol,
        asset_class=instrument.asset_class,
        value=value,
        weight=weight,
        annualized_volatility=annualized_volatility(returns),
        value_at_risk=historical_loss(returns).value_at_risk * value,
        beta=beta(returns, benchmark_returns),
        bond=bond,
        sector=sector if is_equity else None,
        sector_label=sector_label if is_equity else None,
        zone=zone,
        zone_label=zone_label,
    )


NOT_EQUITY = ("NOT_EQUITY", "Hors actions")
ASSET_CLASS_LABELS = {
    AssetClass.EQUITY: "Actions",
    AssetClass.BOND: "Obligations",
    AssetClass.COMMODITY: "Matières premières",
    AssetClass.FOREX: "Devises",
    AssetClass.INDEX: "Indices",
}


def _sector_key(instrument: Instrument) -> tuple[str, str]:
    if instrument.sector is None:
        return NOT_EQUITY
    return instrument.sector.value, SECTOR_LABELS[instrument.sector]


def _zone_key(instrument: Instrument) -> tuple[str, str]:
    zone = zone_of(instrument.asset_class, instrument.market_code)
    return zone.value, ZONE_LABELS[zone]


def _bond_summary(values: np.ndarray, bonds: list[BondRisk | None]) -> BondSummary | None:
    """Obligations du portefeuille : duration modifiée moyenne pondérée par la valeur, et sommes."""
    held = [(float(value), bond) for value, bond in zip(values, bonds, strict=True) if bond]
    bond_value = sum(value for value, _ in held)
    if not held or bond_value == 0:
        return None
    return BondSummary(
        value=bond_value,
        modified_duration=sum(value * bond.modified_duration for value, bond in held) / bond_value,
        dv01=sum(bond.dv01 for _, bond in held),
        rate_shock_loss=sum(bond.rate_shock_loss for _, bond in held),
    )


def _largest_position(instruments: list[Instrument], values: np.ndarray) -> LargestPosition | None:
    invested = float(np.abs(values).sum())
    if invested == 0:
        return None
    column = int(np.argmax(np.abs(values)))
    return LargestPosition(
        symbol=instruments[column].symbol, share_of_invested=float(abs(values[column])) / invested
    )
