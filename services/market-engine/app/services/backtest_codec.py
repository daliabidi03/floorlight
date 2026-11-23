"""Règles, mesures, courbes et exécutions d'un backtest, en JSON (colonne `backtests.strategies`
et paramètres d'un job). Les montants restent des chaînes : aucune perte de `Decimal`."""

from datetime import date
from decimal import Decimal
from typing import Any

from app.domain.backtest.engine import EquityPoint, Trade, TradeReason
from app.domain.backtest.metrics import BacktestMetrics
from app.domain.backtest.performance import BacktestPerformance, MonthlyReturn, PositionStatistics
from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)
from floorlight_execution_model import OrderSide


def operand_to_json(operand: Operand) -> dict[str, Any]:
    return {
        "kind": operand.kind.value,
        "period": operand.period,
        "width": operand.width,
        "value": operand.value,
    }


def operand_from_json(data: dict[str, Any]) -> Operand:
    return Operand(
        OperandKind(data["kind"]),
        period=data.get("period"),
        width=data.get("width"),
        value=data.get("value"),
    )


def rules_to_json(rules: StrategyRules) -> dict[str, Any]:
    return {
        "entry": [_condition_to_json(condition) for condition in rules.entry],
        "entryMatch": rules.entry_match.value,
        "exit": [_condition_to_json(condition) for condition in rules.exit],
        "exitMatch": rules.exit_match.value,
        "stopLoss": _text(rules.stop_loss),
        "takeProfit": _text(rules.take_profit),
    }


def rules_from_json(data: dict[str, Any]) -> StrategyRules:
    return StrategyRules(
        entry=tuple(_condition_from_json(item) for item in data["entry"]),
        entry_match=Match(data["entryMatch"]),
        exit=tuple(_condition_from_json(item) for item in data["exit"]),
        exit_match=Match(data["exitMatch"]),
        stop_loss=_decimal(data.get("stopLoss")),
        take_profit=_decimal(data.get("takeProfit")),
    )


def metrics_to_json(metrics: BacktestMetrics) -> dict[str, Any]:
    return {
        "finalValue": str(metrics.final_value),
        "totalReturn": metrics.total_return,
        "annualizedReturn": metrics.annualized_return,
        "annualizedVolatility": metrics.annualized_volatility,
        "sharpeRatio": metrics.sharpe_ratio,
        "maxDrawdown": metrics.max_drawdown,
        "tradeCount": metrics.trade_count,
        "feesPaid": str(metrics.fees_paid),
        "executionCosts": str(metrics.execution_costs),
        "tradingDays": metrics.trading_days,
    }


def metrics_from_json(data: dict[str, Any]) -> BacktestMetrics:
    return BacktestMetrics(
        final_value=Decimal(data["finalValue"]),
        total_return=data["totalReturn"],
        annualized_return=data["annualizedReturn"],
        annualized_volatility=data["annualizedVolatility"],
        sharpe_ratio=data["sharpeRatio"],
        max_drawdown=data["maxDrawdown"],
        trade_count=data["tradeCount"],
        fees_paid=Decimal(data["feesPaid"]),
        execution_costs=Decimal(data["executionCosts"]),
        trading_days=data["tradingDays"],
    )


def performance_to_json(performance: BacktestPerformance) -> dict[str, Any]:
    """Les mesures d'EXT-237 ; un backtest calculé avant n'a pas cette clé."""
    positions = performance.positions
    return {
        "positions": {
            "closedPositions": positions.closed_positions,
            "winningPositions": positions.winning_positions,
            "losingPositions": positions.losing_positions,
            "winRate": positions.win_rate,
            "averageGain": _text(positions.average_gain),
            "averageLoss": _text(positions.average_loss),
            "bestPosition": _text(positions.best_position),
            "worstPosition": _text(positions.worst_position),
            "profitFactor": positions.profit_factor,
            "hasOpenPosition": positions.has_open_position,
        },
        "monthlyReturns": [
            [month.last_day.isoformat(), month.simple_return]
            for month in performance.monthly_returns
        ],
        "drawdown": list(performance.drawdown),
    }


def performance_from_json(data: dict[str, Any] | None) -> BacktestPerformance | None:
    if data is None:
        return None
    positions = data["positions"]
    return BacktestPerformance(
        positions=PositionStatistics(
            closed_positions=positions["closedPositions"],
            winning_positions=positions["winningPositions"],
            losing_positions=positions["losingPositions"],
            win_rate=positions["winRate"],
            average_gain=_decimal(positions["averageGain"]),
            average_loss=_decimal(positions["averageLoss"]),
            best_position=_decimal(positions["bestPosition"]),
            worst_position=_decimal(positions["worstPosition"]),
            profit_factor=positions["profitFactor"],
            has_open_position=positions["hasOpenPosition"],
        ),
        monthly_returns=tuple(
            MonthlyReturn(date.fromisoformat(day), change) for day, change in data["monthlyReturns"]
        ),
        drawdown=tuple(data["drawdown"]),
    )


def equity_to_json(points: tuple[EquityPoint, ...]) -> list[list[str]]:
    """Compact : [jour, valeur, liquidités, quantité] par séance, soit jusqu'à 1 500 lignes par
    stratégie."""
    return [
        [point.day.isoformat(), str(point.value), str(point.cash), str(point.quantity)]
        for point in points
    ]


def equity_from_json(rows: list[list[str]]) -> tuple[EquityPoint, ...]:
    return tuple(
        EquityPoint(date.fromisoformat(day), Decimal(value), Decimal(cash), Decimal(quantity))
        for day, value, cash, quantity in rows
    )


def trades_to_json(trades: tuple[Trade, ...]) -> list[dict[str, str]]:
    return [
        {
            "day": trade.day.isoformat(),
            "side": trade.side.value,
            "reason": trade.reason.value,
            "quantity": str(trade.quantity),
            "price": str(trade.price),
            "notional": str(trade.notional),
            "commission": str(trade.commission),
            "spreadCost": str(trade.spread_cost),
            "impactCost": str(trade.impact_cost),
        }
        for trade in trades
    ]


def trades_from_json(rows: list[dict[str, str]]) -> tuple[Trade, ...]:
    return tuple(
        Trade(
            day=date.fromisoformat(row["day"]),
            side=OrderSide(row["side"]),
            reason=TradeReason(row["reason"]),
            quantity=Decimal(row["quantity"]),
            price=Decimal(row["price"]),
            notional=Decimal(row["notional"]),
            commission=Decimal(row["commission"]),
            spread_cost=Decimal(row["spreadCost"]),
            impact_cost=Decimal(row["impactCost"]),
        )
        for row in rows
    )


def _condition_to_json(condition: Condition) -> dict[str, Any]:
    return {
        "left": operand_to_json(condition.left),
        "comparison": condition.comparison.value,
        "right": operand_to_json(condition.right),
    }


def _condition_from_json(data: dict[str, Any]) -> Condition:
    return Condition(
        operand_from_json(data["left"]),
        Comparison(data["comparison"]),
        operand_from_json(data["right"]),
    )


def _text(value: Decimal | None) -> str | None:
    return None if value is None else str(value)


def _decimal(value: str | None) -> Decimal | None:
    return None if value is None else Decimal(value)
