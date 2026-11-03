"""Schémas des backtests de trading de paires (FOR-04 ; ADR-024 D4)."""

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import Field

from app.domain.instrument import SYMBOL_PATTERN
from app.domain.pairs.engine import Leg, PairReason, PairTrade
from app.domain.pairs.model import (
    MAX_ENTRY_Z,
    MAX_EXIT_Z,
    MAX_FORMATION_DAYS,
    MAX_STOP_Z,
    MIN_ENTRY_Z,
    MIN_EXIT_Z,
    MIN_FORMATION_DAYS,
    MIN_STOP_Z,
    PairRules,
)
from app.schemas.backtests import (
    MAX_CAPITAL,
    MIN_CAPITAL,
    BacktestMetricsResponse,
    EquityPointResponse,
    to_metrics_response,
)
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.data_source_repository import DataSource
from app.services.errors import RuleViolationError
from app.services.pairs_backtest_repository import (
    PairsBacktestSummary,
    StoredPairsBacktest,
    StoredPairStrategy,
)
from app.services.pairs_backtest_service import (
    MAX_YEARS,
    MIN_YEARS,
    NAME_MAX_LENGTH,
    PairsBacktestRequest,
)
from floorlight_execution_model import OrderSide

CURVE_QUANTUM = Decimal("0.01")
Z_DIGITS = 4


class PairsBacktestCreateRequest(CamelModel):
    name: str | None = Field(default=None, min_length=1, max_length=NAME_MAX_LENGTH)
    symbol_a: str = Field(pattern=SYMBOL_PATTERN.pattern, examples=["GC"])
    symbol_b: str = Field(pattern=SYMBOL_PATTERN.pattern, examples=["SI"])
    years: int = Field(
        default=2, ge=MIN_YEARS, le=MAX_YEARS, description="Années de trading, jusqu'à la fin"
    )
    formation_days: int = Field(
        default=120,
        ge=MIN_FORMATION_DAYS,
        le=MAX_FORMATION_DAYS,
        description="Séances avant le trading, qui estiment le modèle de la paire",
    )
    entry_z: float = Field(default=2.0, ge=MIN_ENTRY_Z, le=MAX_ENTRY_Z)
    exit_z: float = Field(default=0.5, ge=MIN_EXIT_Z, le=MAX_EXIT_Z)
    stop_z: float = Field(default=4.0, ge=MIN_STOP_Z, le=MAX_STOP_Z)
    initial_capital: Decimal = Field(
        ge=MIN_CAPITAL,
        le=MAX_CAPITAL,
        decimal_places=2,
        description="Dans la devise commune des deux instruments",
        examples=["10000"],
    )

    def to_request(self) -> PairsBacktestRequest:
        """Seuils incohérents entre eux (sortie au-dessus de l'entrée…) : 422 expliqué."""
        try:
            rules = PairRules(self.formation_days, self.entry_z, self.exit_z, self.stop_z)
        except ValueError as problem:
            raise RuleViolationError("INVALID_RULES", f"{problem}.") from problem
        return PairsBacktestRequest(
            symbol_a=self.symbol_a,
            symbol_b=self.symbol_b,
            years=self.years,
            rules=rules,
            initial_capital=self.initial_capital,
            name=self.name,
        )


class PairRulesResponse(CamelModel):
    formation_days: int
    entry_z: float
    exit_z: float
    stop_z: float


class PairModelResponse(CamelModel):
    beta: float = Field(description="Pente de ln A sur ln B pendant la formation")
    spread_mean: float = Field(description="Moyenne de l'écart ln A - bêta ln B")
    spread_std: float = Field(description="Écart-type de cet écart")
    returns_correlation: float = Field(description="Corrélation des rendements journaliers")


class PairTradeResponse(CamelModel):
    day: date
    leg: Leg
    symbol: str
    side: OrderSide
    reason: PairReason
    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal


class PairStrategyResponse(CamelModel):
    key: str = Field(examples=["pairs"], description="`pairs`, ou `reference`")
    name: str
    metrics: BacktestMetricsResponse
    equity: list[EquityPointResponse]
    trades: list[PairTradeResponse]


class ZScorePointResponse(CamelModel):
    day: date
    value: float = Field(description="Écart réduit à la clôture")


class PairsBacktestResponse(CamelModel):
    id: UUID
    job_id: UUID
    name: str
    symbol_a: str
    name_a: str
    symbol_b: str
    name_b: str
    currency: str
    formation_first_day: date
    first_day: date = Field(description="Dernière séance de formation, première décision")
    last_day: date
    initial_capital: Decimal
    rules: PairRulesResponse
    model: PairModelResponse
    strategies: list[PairStrategyResponse] = Field(description="Les paires, puis la référence")
    z_scores: list[ZScorePointResponse]
    sources: list[DataSourceResponse]
    is_synthetic: bool
    execution_model_version: str
    created_at: datetime


class PairsBacktestSummaryResponse(CamelModel):
    id: UUID
    name: str
    symbol_a: str
    symbol_b: str
    currency: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    is_synthetic: bool
    created_at: datetime
    pairs_return: float
    reference_return: float


def _trade_response(trade: PairTrade, backtest: StoredPairsBacktest) -> PairTradeResponse:
    return PairTradeResponse(
        day=trade.day,
        leg=trade.leg,
        symbol=backtest.symbol_a if trade.leg is Leg.A else backtest.symbol_b,
        side=trade.side,
        reason=trade.reason,
        quantity=trade.quantity,
        price=trade.price,
        notional=trade.notional,
        commission=trade.commission,
        spread_cost=trade.spread_cost,
        impact_cost=trade.impact_cost,
    )


def _strategy_response(
    strategy: StoredPairStrategy, backtest: StoredPairsBacktest
) -> PairStrategyResponse:
    return PairStrategyResponse(
        key=strategy.key,
        name=strategy.name,
        metrics=to_metrics_response(strategy.metrics),
        equity=[
            EquityPointResponse(day=point.day, value=point.value.quantize(CURVE_QUANTUM))
            for point in strategy.equity
        ],
        trades=[_trade_response(trade, backtest) for trade in strategy.trades],
    )


def to_pairs_backtest_response(
    backtest: StoredPairsBacktest, sources: list[DataSource]
) -> PairsBacktestResponse:
    pairs = backtest.strategies[0]
    return PairsBacktestResponse(
        id=backtest.id,
        job_id=backtest.job_id,
        name=backtest.name,
        symbol_a=backtest.symbol_a,
        name_a=backtest.name_a,
        symbol_b=backtest.symbol_b,
        name_b=backtest.name_b,
        currency=backtest.currency,
        formation_first_day=backtest.formation_first_day,
        first_day=backtest.first_day,
        last_day=backtest.last_day,
        initial_capital=backtest.initial_capital,
        rules=PairRulesResponse(
            formation_days=backtest.rules.formation_days,
            entry_z=backtest.rules.entry_z,
            exit_z=backtest.rules.exit_z,
            stop_z=backtest.rules.stop_z,
        ),
        model=PairModelResponse(
            beta=backtest.model.beta,
            spread_mean=backtest.model.spread_mean,
            spread_std=backtest.model.spread_std,
            returns_correlation=backtest.model.returns_correlation,
        ),
        strategies=[_strategy_response(strategy, backtest) for strategy in backtest.strategies],
        z_scores=[
            ZScorePointResponse(day=point.day, value=round(point.z_score, Z_DIGITS))
            for point in pairs.equity
        ],
        sources=[to_source_response(source) for source in sources],
        is_synthetic=backtest.is_synthetic,
        execution_model_version=backtest.execution_model_version,
        created_at=backtest.created_at,
    )


def to_pairs_summary_response(summary: PairsBacktestSummary) -> PairsBacktestSummaryResponse:
    return PairsBacktestSummaryResponse(
        id=summary.id,
        name=summary.name,
        symbol_a=summary.symbol_a,
        symbol_b=summary.symbol_b,
        currency=summary.currency,
        first_day=summary.first_day,
        last_day=summary.last_day,
        initial_capital=summary.initial_capital,
        is_synthetic=summary.is_synthetic,
        created_at=summary.created_at,
        pairs_return=summary.pairs_return,
        reference_return=summary.reference_return,
    )
