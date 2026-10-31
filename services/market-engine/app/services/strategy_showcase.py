"""Vitrine des stratégies de la page d'accueil (refonte visuelle 2, ADR-022 D6) : chaque stratégie
de la bibliothèque, réglée par défaut, testée sur les cinq dernières années d'un instrument, avec
le modèle d'exécution unique (le même que le trading manuel et l'écran Stratégies).

Un visiteur voit le backtest d'une obligation du Trésor américain, dont le prix est calculé sur les
courbes officielles (affichable à tous, ADR-022 D1) ; un utilisateur connecté, celui de Coca-Cola
(historique de Yahoo Finance, ADR-020 D6). Recalculée chaque jour par `official-data`.
"""

import json
import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any

from sqlalchemy import Engine, text

from app.domain.backtest.library import TEMPLATES
from app.domain.market_overview import downsample
from app.services.backtest_service import BacktestRequest, BacktestService, StrategyChoice
from app.services.candle_repository import CandleRepository
from app.services.errors import RuleViolationError
from floorlight_jobs import JobFailedError

_logger = logging.getLogger(__name__)


class Audience(StrEnum):
    PUBLIC = "PUBLIC"
    SIGNED_IN = "SIGNED_IN"


SHOWCASE_SYMBOLS = {Audience.PUBLIC: "UST-2035", Audience.SIGNED_IN: "KO"}
SHOWCASE_YEARS = 5
SHOWCASE_CAPITAL = Decimal("100000")
BASE = 100.0


@dataclass(frozen=True, slots=True)
class ShowcaseStrategy:
    template_id: str
    name: str
    description: str
    total_return: float
    annualized_return: float | None
    sharpe_ratio: float | None
    max_drawdown: float
    trade_count: int
    # Valeur du portefeuille en base 100 (F-STR-04), au plus 60 points
    points: list[tuple[date, float]]


@dataclass(frozen=True, slots=True)
class Showcase:
    audience: Audience
    symbol: str
    currency: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    sources: list[str]
    is_synthetic: bool
    execution_parameters_version: int
    strategies: list[ShowcaseStrategy]
    computed_at: datetime


class StrategyShowcaseRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save(self, showcase: Showcase) -> None:
        statement = text(
            """
            INSERT INTO strategy_showcases (
                audience, symbol, currency, first_day, last_day, initial_capital, sources,
                is_synthetic, execution_parameters_version, strategies, computed_at)
            VALUES (
                :audience, :symbol, :currency, :first_day, :last_day, :initial_capital, :sources,
                :is_synthetic, :version, CAST(:strategies AS jsonb), :computed_at)
            ON CONFLICT (audience) DO UPDATE SET
                symbol = EXCLUDED.symbol, currency = EXCLUDED.currency,
                first_day = EXCLUDED.first_day, last_day = EXCLUDED.last_day,
                initial_capital = EXCLUDED.initial_capital, sources = EXCLUDED.sources,
                is_synthetic = EXCLUDED.is_synthetic,
                execution_parameters_version = EXCLUDED.execution_parameters_version,
                strategies = EXCLUDED.strategies, computed_at = EXCLUDED.computed_at
            """
        )
        with self.engine.begin() as connection:
            connection.execute(
                statement,
                {
                    "audience": showcase.audience.value,
                    "symbol": showcase.symbol,
                    "currency": showcase.currency,
                    "first_day": showcase.first_day,
                    "last_day": showcase.last_day,
                    "initial_capital": showcase.initial_capital,
                    "sources": showcase.sources,
                    "is_synthetic": showcase.is_synthetic,
                    "version": showcase.execution_parameters_version,
                    "strategies": json.dumps(
                        [_strategy_to_json(item) for item in showcase.strategies]
                    ),
                    "computed_at": showcase.computed_at,
                },
            )

    def find(self, audience: Audience) -> Showcase | None:
        query = text("SELECT * FROM strategy_showcases WHERE audience = :audience")
        with self.engine.connect() as connection:
            row = connection.execute(query, {"audience": audience.value}).mappings().first()
        if row is None:
            return None
        return Showcase(
            audience=Audience(row["audience"]),
            symbol=row["symbol"],
            currency=row["currency"],
            first_day=row["first_day"],
            last_day=row["last_day"],
            initial_capital=row["initial_capital"],
            sources=list(row["sources"]),
            is_synthetic=row["is_synthetic"],
            execution_parameters_version=row["execution_parameters_version"],
            strategies=[_strategy_from_json(item) for item in row["strategies"]],
            computed_at=row["computed_at"],
        )


class StrategyShowcaseRefresh:
    def __init__(
        self,
        backtests: BacktestService,
        candles: CandleRepository,
        repository: StrategyShowcaseRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.backtests = backtests
        self.candles = candles
        self.repository = repository
        self.clock = clock

    def refresh(self) -> int:
        """Recalcule la vitrine de chaque public ; renvoie le nombre de vitrines écrites."""
        written = 0
        for audience, symbol in SHOWCASE_SYMBOLS.items():
            showcase = self._compute(audience, symbol)
            if showcase is not None:
                self.repository.save(showcase)
                written += 1
        return written

    def _compute(self, audience: Audience, symbol: str) -> Showcase | None:
        bounds = self.candles.history_range_of(symbol)
        if bounds is None:
            return None
        first_day = _years_before(bounds.last_day, SHOWCASE_YEARS)
        request = BacktestRequest(
            symbol=symbol,
            first_day=max(first_day, bounds.first_day),
            last_day=bounds.last_day,
            initial_capital=SHOWCASE_CAPITAL,
            strategies=tuple(StrategyChoice(template_id=template.id) for template in TEMPLATES),
        )
        try:
            computed = self.backtests.compute(request, lambda _percent, _label: None)
        except (JobFailedError, RuleViolationError) as problem:
            _logger.warning(
                "vitrine des stratégies non calculée",
                extra={"symbol": symbol, "problem": str(problem)},
            )
            return None
        templates = {template.id: template for template in TEMPLATES}
        return Showcase(
            audience=audience,
            symbol=symbol,
            currency=computed.currency,
            first_day=computed.first_day,
            last_day=computed.last_day,
            initial_capital=SHOWCASE_CAPITAL,
            sources=list(computed.sources),
            is_synthetic=computed.is_synthetic,
            execution_parameters_version=computed.execution_parameters_version,
            strategies=[
                ShowcaseStrategy(
                    template_id=strategy.template_id or "",
                    name=strategy.name,
                    description=templates[strategy.template_id or ""].description,
                    total_return=strategy.metrics.total_return,
                    annualized_return=strategy.metrics.annualized_return,
                    sharpe_ratio=strategy.metrics.sharpe_ratio,
                    max_drawdown=strategy.metrics.max_drawdown,
                    trade_count=strategy.metrics.trade_count,
                    points=downsample(
                        [
                            (point.day, float(point.value / SHOWCASE_CAPITAL) * BASE)
                            for point in strategy.equity
                        ]
                    ),
                )
                for strategy in computed.strategies
            ],
            computed_at=self.clock(),
        )


def _years_before(day: date, years: int) -> date:
    """Le même jour, `years` ans plus tôt ; le 28 février pour un 29 février."""
    try:
        return day.replace(year=day.year - years)
    except ValueError:
        return day.replace(year=day.year - years, day=28)


def _strategy_to_json(strategy: ShowcaseStrategy) -> dict[str, Any]:
    return {
        "templateId": strategy.template_id,
        "name": strategy.name,
        "description": strategy.description,
        "totalReturn": strategy.total_return,
        "annualizedReturn": strategy.annualized_return,
        "sharpeRatio": strategy.sharpe_ratio,
        "maxDrawdown": strategy.max_drawdown,
        "tradeCount": strategy.trade_count,
        "points": [[day.isoformat(), value] for day, value in strategy.points],
    }


def _strategy_from_json(data: dict[str, Any]) -> ShowcaseStrategy:
    return ShowcaseStrategy(
        template_id=data["templateId"],
        name=data["name"],
        description=data["description"],
        total_return=data["totalReturn"],
        annualized_return=data["annualizedReturn"],
        sharpe_ratio=data["sharpeRatio"],
        max_drawdown=data["maxDrawdown"],
        trade_count=data["tradeCount"],
        points=[(date.fromisoformat(day), value) for day, value in data["points"]],
    )
