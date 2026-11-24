"""La table `backtests` (migration 0029) : un backtest et ses stratégies, écrits d'un bloc."""

import json
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, RowMapping, text

from app.domain.backtest.engine import EquityPoint, Trade
from app.domain.backtest.metrics import BacktestMetrics
from app.domain.backtest.performance import BacktestPerformance
from app.domain.backtest.rules import StrategyRules
from app.domain.decimals import without_trailing_zeros
from app.services.backtest_codec import (
    equity_from_json,
    equity_to_json,
    metrics_from_json,
    metrics_to_json,
    performance_from_json,
    performance_to_json,
    rules_from_json,
    rules_to_json,
    trades_from_json,
    trades_to_json,
)

LIST_LIMIT = 100


@dataclass(frozen=True, slots=True)
class StoredStrategy:
    """Une stratégie du backtest : `key` la désigne dans la comparaison et l'export (s1, s2…) ;
    `template_id` est celui de la bibliothèque, ou None pour une stratégie construite."""

    key: str
    name: str
    template_id: str | None
    parameters: dict[str, float]
    rules: StrategyRules
    metrics: BacktestMetrics
    equity: tuple[EquityPoint, ...]
    trades: tuple[Trade, ...]
    # Mesures d'EXT-237 ; None pour un backtest calculé avant elles
    performance: BacktestPerformance | None = None


@dataclass(frozen=True, slots=True)
class StoredBacktest:
    id: UUID
    owner_id: UUID
    job_id: UUID
    name: str
    symbol: str
    currency: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    sources: tuple[str, ...]
    is_synthetic: bool
    execution_model_version: str
    execution_parameters_version: int
    strategies: tuple[StoredStrategy, ...]
    created_at: datetime


@dataclass(frozen=True, slots=True)
class StrategyOutcome:
    name: str
    total_return: float


@dataclass(frozen=True, slots=True)
class BacktestSummary:
    """Une ligne de « Mes analyses » : sans courbes ni exécutions."""

    id: UUID
    name: str
    symbol: str
    currency: str
    first_day: date
    last_day: date
    initial_capital: Decimal
    is_synthetic: bool
    created_at: datetime
    outcomes: tuple[StrategyOutcome, ...]


class BacktestRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save(self, backtest: StoredBacktest) -> None:
        query = text(
            """
            INSERT INTO backtests (id, owner_id, job_id, name, symbol, currency, first_day,
                                   last_day, initial_capital, sources, is_synthetic,
                                   execution_model_version, execution_parameters_version,
                                   strategies, created_at)
            VALUES (:id, :owner_id, :job_id, :name, :symbol, :currency, :first_day, :last_day,
                    :initial_capital, :sources, :is_synthetic, :execution_model_version,
                    :execution_parameters_version, CAST(:strategies AS jsonb), :created_at)
            """
        )
        values = {
            "id": backtest.id,
            "owner_id": backtest.owner_id,
            "job_id": backtest.job_id,
            "name": backtest.name,
            "symbol": backtest.symbol,
            "currency": backtest.currency,
            "first_day": backtest.first_day,
            "last_day": backtest.last_day,
            "initial_capital": backtest.initial_capital,
            "sources": list(backtest.sources),
            "is_synthetic": backtest.is_synthetic,
            "execution_model_version": backtest.execution_model_version,
            "execution_parameters_version": backtest.execution_parameters_version,
            "strategies": json.dumps([_strategy_to_json(item) for item in backtest.strategies]),
            "created_at": backtest.created_at,
        }
        with self.engine.begin() as connection:
            connection.execute(query, values)

    def find(self, backtest_id: UUID) -> StoredBacktest | None:
        query = text(
            """
            SELECT id, owner_id, job_id, name, symbol, currency, first_day, last_day,
                   initial_capital, sources, is_synthetic, execution_model_version,
                   execution_parameters_version, strategies, created_at
            FROM backtests WHERE id = :id
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"id": backtest_id}).mappings().one_or_none()
        return None if row is None else _backtest(row)

    def list_for_owner(self, owner_id: UUID) -> list[BacktestSummary]:
        """Les backtests du propriétaire, du plus récent au plus ancien ; les rendements de chaque
        stratégie sont lus dans le JSON par PostgreSQL, sans relire les courbes."""
        query = text(
            """
            SELECT id, name, symbol, currency, first_day, last_day, initial_capital, is_synthetic,
                   created_at,
                   (SELECT jsonb_agg(jsonb_build_object(
                               'name', strategy ->> 'name',
                               'totalReturn', strategy -> 'metrics' -> 'totalReturn')
                           ORDER BY ordinality)
                    FROM jsonb_array_elements(strategies)
                         WITH ORDINALITY AS item(strategy, ordinality)
                   ) AS outcomes
            FROM backtests
            WHERE owner_id = :owner_id
            ORDER BY created_at DESC
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id, "limit": LIST_LIMIT}).mappings()
            return [_summary(row) for row in rows]


def _strategy_to_json(strategy: StoredStrategy) -> dict[str, Any]:
    return {
        "key": strategy.key,
        "name": strategy.name,
        "templateId": strategy.template_id,
        "parameters": strategy.parameters,
        "rules": rules_to_json(strategy.rules),
        "metrics": metrics_to_json(strategy.metrics),
        "equity": equity_to_json(strategy.equity),
        "trades": trades_to_json(strategy.trades),
        **(
            {"performance": performance_to_json(strategy.performance)}
            if strategy.performance is not None
            else {}
        ),
    }


def _strategy_from_json(data: dict[str, Any]) -> StoredStrategy:
    return StoredStrategy(
        key=data["key"],
        name=data["name"],
        template_id=data["templateId"],
        parameters=data["parameters"],
        rules=rules_from_json(data["rules"]),
        metrics=metrics_from_json(data["metrics"]),
        equity=equity_from_json(data["equity"]),
        trades=trades_from_json(data["trades"]),
        performance=performance_from_json(data.get("performance")),
    )


def _backtest(row: RowMapping) -> StoredBacktest:
    return StoredBacktest(
        id=row["id"],
        owner_id=row["owner_id"],
        job_id=row["job_id"],
        name=row["name"],
        symbol=row["symbol"],
        currency=row["currency"],
        first_day=row["first_day"],
        last_day=row["last_day"],
        initial_capital=without_trailing_zeros(Decimal(row["initial_capital"])),
        sources=tuple(row["sources"]),
        is_synthetic=row["is_synthetic"],
        execution_model_version=row["execution_model_version"],
        execution_parameters_version=row["execution_parameters_version"],
        strategies=tuple(_strategy_from_json(item) for item in row["strategies"]),
        created_at=row["created_at"],
    )


def _summary(row: RowMapping) -> BacktestSummary:
    return BacktestSummary(
        id=row["id"],
        name=row["name"],
        symbol=row["symbol"],
        currency=row["currency"],
        first_day=row["first_day"],
        last_day=row["last_day"],
        initial_capital=without_trailing_zeros(Decimal(row["initial_capital"])),
        is_synthetic=row["is_synthetic"],
        created_at=row["created_at"],
        outcomes=tuple(
            StrategyOutcome(item["name"], item["totalReturn"]) for item in row["outcomes"] or []
        ),
    )
