"""La table `pairs_backtests` (migration 0033) : un backtest de paires, écrit et lu d'un bloc."""

import json
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, RowMapping, text

from app.domain.backtest.metrics import BacktestMetrics
from app.domain.decimals import without_trailing_zeros
from app.domain.pairs.engine import Leg, PairPoint, PairReason, PairTrade
from app.domain.pairs.model import PairModel, PairRules
from app.services.backtest_codec import metrics_from_json, metrics_to_json
from floorlight_execution_model import OrderSide

LIST_LIMIT = 100
PAIRS_KEY = "pairs"
REFERENCE_KEY = "reference"


@dataclass(frozen=True, slots=True)
class StoredPairStrategy:
    """La stratégie de paires (`pairs`) ou sa référence achat-conservation (`reference`)."""

    key: str
    name: str
    metrics: BacktestMetrics
    equity: tuple[PairPoint, ...]
    trades: tuple[PairTrade, ...]


@dataclass(frozen=True, slots=True)
class StoredPairsBacktest:
    id: UUID
    owner_id: UUID
    job_id: UUID
    name: str
    symbol_a: str
    name_a: str
    symbol_b: str
    name_b: str
    currency: str
    formation_first_day: date
    first_day: date
    last_day: date
    initial_capital: Decimal
    rules: PairRules
    model: PairModel
    strategies: tuple[StoredPairStrategy, ...]
    sources: tuple[str, ...]
    is_synthetic: bool
    execution_model_version: str
    # Version des paramètres d'exécution de la classe d'actif de chaque instrument
    execution_parameters_versions: dict[str, int]
    created_at: datetime


@dataclass(frozen=True, slots=True)
class PairsBacktestSummary:
    """Une ligne de « Mes analyses » : sans courbes ni exécutions."""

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


class PairsBacktestRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save(self, backtest: StoredPairsBacktest) -> None:
        query = text(
            """
            INSERT INTO pairs_backtests (id, owner_id, job_id, name, symbol_a, name_a, symbol_b,
                                         name_b, currency,
                                         formation_first_day, first_day, last_day,
                                         initial_capital, rules, model, strategies, z_scores,
                                         sources, is_synthetic, execution_model_version,
                                         execution_parameters_versions, created_at)
            VALUES (:id, :owner_id, :job_id, :name, :symbol_a, :name_a, :symbol_b, :name_b,
                    :currency,
                    :formation_first_day, :first_day, :last_day, :initial_capital,
                    CAST(:rules AS jsonb), CAST(:model AS jsonb), CAST(:strategies AS jsonb),
                    CAST(:z_scores AS jsonb), :sources, :is_synthetic, :execution_model_version,
                    CAST(:execution_parameters_versions AS jsonb), :created_at)
            """
        )
        pairs = next(item for item in backtest.strategies if item.key == PAIRS_KEY)
        values = {
            "id": backtest.id,
            "owner_id": backtest.owner_id,
            "job_id": backtest.job_id,
            "name": backtest.name,
            "symbol_a": backtest.symbol_a,
            "name_a": backtest.name_a,
            "symbol_b": backtest.symbol_b,
            "name_b": backtest.name_b,
            "currency": backtest.currency,
            "formation_first_day": backtest.formation_first_day,
            "first_day": backtest.first_day,
            "last_day": backtest.last_day,
            "initial_capital": backtest.initial_capital,
            "rules": json.dumps(_rules_to_json(backtest.rules)),
            "model": json.dumps(_model_to_json(backtest.model)),
            "strategies": json.dumps([_strategy_to_json(item) for item in backtest.strategies]),
            "z_scores": json.dumps([point.z_score for point in pairs.equity]),
            "sources": list(backtest.sources),
            "is_synthetic": backtest.is_synthetic,
            "execution_model_version": backtest.execution_model_version,
            "execution_parameters_versions": json.dumps(backtest.execution_parameters_versions),
            "created_at": backtest.created_at,
        }
        with self.engine.begin() as connection:
            connection.execute(query, values)

    def find(self, backtest_id: UUID) -> StoredPairsBacktest | None:
        query = text(
            """
            SELECT id, owner_id, job_id, name, symbol_a, name_a, symbol_b, name_b, currency,
                   formation_first_day,
                   first_day, last_day, initial_capital, rules, model, strategies, z_scores,
                   sources, is_synthetic, execution_model_version, execution_parameters_versions,
                   created_at
            FROM pairs_backtests WHERE id = :id
            """
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"id": backtest_id}).mappings().one_or_none()
        return None if row is None else _backtest(row)

    def list_for_owner(self, owner_id: UUID) -> list[PairsBacktestSummary]:
        """Du plus récent au plus ancien ; les deux rendements sont lus dans le JSON par
        PostgreSQL, sans relire les courbes."""
        query = text(
            """
            SELECT id, name, symbol_a, symbol_b, currency, first_day, last_day, initial_capital,
                   is_synthetic, created_at,
                   (strategies -> 0 -> 'metrics' ->> 'totalReturn')::float AS pairs_return,
                   (strategies -> 1 -> 'metrics' ->> 'totalReturn')::float AS reference_return
            FROM pairs_backtests
            WHERE owner_id = :owner_id
            ORDER BY created_at DESC
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id, "limit": LIST_LIMIT}).mappings()
            return [_summary(row) for row in rows]


def _rules_to_json(rules: PairRules) -> dict[str, Any]:
    return {
        "formationDays": rules.formation_days,
        "entryZ": rules.entry_z,
        "exitZ": rules.exit_z,
        "stopZ": rules.stop_z,
    }


def _rules_from_json(data: dict[str, Any]) -> PairRules:
    return PairRules(data["formationDays"], data["entryZ"], data["exitZ"], data["stopZ"])


def _model_to_json(model: PairModel) -> dict[str, Any]:
    return {
        "beta": model.beta,
        "intercept": model.intercept,
        "spreadMean": model.spread_mean,
        "spreadStd": model.spread_std,
        "returnsCorrelation": model.returns_correlation,
    }


def _model_from_json(data: dict[str, Any]) -> PairModel:
    return PairModel(
        data["beta"],
        data["intercept"],
        data["spreadMean"],
        data["spreadStd"],
        data["returnsCorrelation"],
    )


def _strategy_to_json(strategy: StoredPairStrategy) -> dict[str, Any]:
    """Compact : [jour, valeur, liquidités, quantité de A, quantité de B] par séance."""
    return {
        "key": strategy.key,
        "name": strategy.name,
        "metrics": metrics_to_json(strategy.metrics),
        "equity": [
            [
                point.day.isoformat(),
                str(point.value),
                str(point.cash),
                str(point.quantity_a),
                str(point.quantity_b),
            ]
            for point in strategy.equity
        ],
        "trades": [
            {
                "day": trade.day.isoformat(),
                "leg": trade.leg.value,
                "side": trade.side.value,
                "reason": trade.reason.value,
                "quantity": str(trade.quantity),
                "price": str(trade.price),
                "notional": str(trade.notional),
                "commission": str(trade.commission),
                "spreadCost": str(trade.spread_cost),
                "impactCost": str(trade.impact_cost),
            }
            for trade in strategy.trades
        ],
    }


def _strategy_from_json(data: dict[str, Any], z_scores: list[float]) -> StoredPairStrategy:
    # Seule la stratégie de paires a un écart réduit ; la référence n'en a pas besoin
    scores = z_scores if data["key"] == PAIRS_KEY else [0.0] * len(data["equity"])
    return StoredPairStrategy(
        key=data["key"],
        name=data["name"],
        metrics=metrics_from_json(data["metrics"]),
        equity=tuple(
            PairPoint(
                date.fromisoformat(day),
                Decimal(value),
                Decimal(cash),
                Decimal(quantity_a),
                Decimal(quantity_b),
                score,
            )
            for (day, value, cash, quantity_a, quantity_b), score in zip(
                data["equity"], scores, strict=True
            )
        ),
        trades=tuple(
            PairTrade(
                day=date.fromisoformat(row["day"]),
                leg=Leg(row["leg"]),
                side=OrderSide(row["side"]),
                reason=PairReason(row["reason"]),
                quantity=Decimal(row["quantity"]),
                price=Decimal(row["price"]),
                notional=Decimal(row["notional"]),
                commission=Decimal(row["commission"]),
                spread_cost=Decimal(row["spreadCost"]),
                impact_cost=Decimal(row["impactCost"]),
            )
            for row in data["trades"]
        ),
    )


def _backtest(row: RowMapping) -> StoredPairsBacktest:
    return StoredPairsBacktest(
        id=row["id"],
        owner_id=row["owner_id"],
        job_id=row["job_id"],
        name=row["name"],
        symbol_a=row["symbol_a"],
        name_a=row["name_a"],
        symbol_b=row["symbol_b"],
        name_b=row["name_b"],
        currency=row["currency"],
        formation_first_day=row["formation_first_day"],
        first_day=row["first_day"],
        last_day=row["last_day"],
        initial_capital=without_trailing_zeros(Decimal(row["initial_capital"])),
        rules=_rules_from_json(row["rules"]),
        model=_model_from_json(row["model"]),
        strategies=tuple(_strategy_from_json(item, row["z_scores"]) for item in row["strategies"]),
        sources=tuple(row["sources"]),
        is_synthetic=row["is_synthetic"],
        execution_model_version=row["execution_model_version"],
        execution_parameters_versions=dict(row["execution_parameters_versions"]),
        created_at=row["created_at"],
    )


def _summary(row: RowMapping) -> PairsBacktestSummary:
    return PairsBacktestSummary(
        id=row["id"],
        name=row["name"],
        symbol_a=row["symbol_a"],
        symbol_b=row["symbol_b"],
        currency=row["currency"],
        first_day=row["first_day"],
        last_day=row["last_day"],
        initial_capital=without_trailing_zeros(Decimal(row["initial_capital"])),
        is_synthetic=row["is_synthetic"],
        created_at=row["created_at"],
        pairs_return=row["pairs_return"],
        reference_return=row["reference_return"],
    )
