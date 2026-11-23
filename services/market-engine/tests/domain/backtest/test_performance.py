"""Mesures tirées du journal des ordres et de la courbe (EXT-237), sur des exemples calculés à la
main (fiches F-STR-13 et F-STR-14 de docs/formules.md).

Positions de 10 titres, 1 de courtage par ordre ; prix exécutés, fourchette et impact compris :
- P1 : achat à 100 (coût 1 001), vente à 110 (1 100 - 1 = 1 099) : +98 ;
- P2 : achat à 105 (coût 1 051, coût moyen 105,10), vendue en deux fois à 100 :
  4 titres (400 - 1 - 4 x 105,10 = -21,40) puis 6 (600 - 1 - 6 x 105,10 = -31,60) : -53 ;
- P3 : achat à 50 (coût 501), vente à 54 (539) : +38 ;
- P4 : achat à 60, encore ouverte à la fin : pas comptée.
Refermées 3, gagnantes 2, perdantes 1, taux de réussite 2/3, gain moyen (98 + 38) / 2 = 68,
perte moyenne -53, meilleure +98, pire -53, facteur de profit 136 / 53 = 2,566.
"""

from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.domain.backtest.engine import EquityPoint, Trade, TradeReason, run_strategy
from app.domain.backtest.metrics import compute_metrics
from app.domain.backtest.performance import (
    drawdown_series,
    measure_performance,
    position_statistics,
)
from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)
from app.domain.risk_metrics import max_drawdown
from floorlight_execution_model import OrderSide
from tests.domain.backtest.bars import closing_bars, costs

CAPITAL = Decimal(10_000)
START = date(2026, 1, 5)


def trade(offset: int, side: OrderSide, price: str, quantity: int = 10) -> Trade:
    return Trade(
        day=START + timedelta(days=offset),
        side=side,
        reason=TradeReason.ENTRY if side is OrderSide.BUY else TradeReason.EXIT,
        quantity=Decimal(quantity),
        price=Decimal(price),
        notional=Decimal(price) * quantity,
        commission=Decimal(1),
        spread_cost=Decimal("0.5"),
        impact_cost=Decimal("0.5"),
    )


JOURNAL = (
    trade(0, OrderSide.BUY, "100"),
    trade(3, OrderSide.SELL, "110"),
    trade(5, OrderSide.BUY, "105"),
    trade(7, OrderSide.SELL, "100", quantity=4),
    trade(8, OrderSide.SELL, "100", quantity=6),
    trade(10, OrderSide.BUY, "50"),
    trade(12, OrderSide.SELL, "54"),
    trade(14, OrderSide.BUY, "60"),
)


def test_positions_match_the_hand_calculation() -> None:
    statistics = position_statistics(JOURNAL)

    assert statistics.closed_positions == 3
    assert (statistics.winning_positions, statistics.losing_positions) == (2, 1)
    assert statistics.win_rate == pytest.approx(2 / 3)
    assert statistics.average_gain == Decimal(68)
    assert statistics.average_loss == Decimal(-53)
    assert (statistics.best_position, statistics.worst_position) == (Decimal(98), Decimal(-53))
    assert statistics.profit_factor == pytest.approx(136 / 53)
    assert statistics.has_open_position is True


def test_a_position_sold_in_two_parts_counts_once() -> None:
    statistics = position_statistics(JOURNAL[2:5])

    assert statistics.closed_positions == 1
    assert statistics.worst_position == Decimal(-53)
    assert statistics.has_open_position is False


def test_without_any_closed_position_nothing_is_defined() -> None:
    statistics = position_statistics((trade(0, OrderSide.BUY, "100"),))

    assert statistics.closed_positions == 0
    assert statistics.win_rate is None
    assert statistics.average_gain is None
    assert statistics.best_position is None
    assert statistics.profit_factor is None
    assert statistics.has_open_position is True


def test_without_a_losing_position_the_profit_factor_is_undefined() -> None:
    statistics = position_statistics(JOURNAL[:2])

    assert statistics.win_rate == 1
    assert statistics.average_loss is None
    assert statistics.profit_factor is None


def test_the_drawdown_series_matches_the_hand_calculation() -> None:
    """Capital 100 ; valeurs 95, 105, 84, 105, 110 ; plus hauts 100, 105, 105, 105, 110 :
    1 - 95/100 = 0,05 ; 0 ; 1 - 84/105 = 0,20 ; 0 ; 0."""
    values = [Decimal(value) for value in (95, 105, 84, 105, 110)]

    series = drawdown_series(Decimal(100), values)

    assert series == pytest.approx((0.05, 0.0, 0.2, 0.0, 0.0))
    assert max(series) == pytest.approx(max_drawdown([100.0, *(float(v) for v in values)]))


def test_the_months_are_those_of_the_explanation() -> None:
    """F-STR-10 : fins de mois 10 050, 10 096, 10 042 pour 10 000 au départ."""
    equity = (
        EquityPoint(date(2026, 1, 30), Decimal(10_050), Decimal(0), Decimal(0)),
        EquityPoint(date(2026, 2, 27), Decimal(10_096), Decimal(0), Decimal(0)),
        EquityPoint(date(2026, 3, 31), Decimal(10_042), Decimal(0), Decimal(0)),
    )

    performance = measure_performance(CAPITAL, equity, ())

    assert [month.last_day for month in performance.monthly_returns] == [
        date(2026, 1, 30),
        date(2026, 2, 27),
        date(2026, 3, 31),
    ]
    assert [round(month.simple_return, 4) for month in performance.monthly_returns] == [
        0.005,
        0.0046,
        -0.0053,
    ]
    assert len(performance.drawdown) == len(equity)


def test_closed_results_add_up_to_the_change_in_value_of_a_real_run() -> None:
    """Reproduit l'erreur corrigée par EXT-237 : la fourchette et l'impact, déjà dans le prix
    exécuté, étaient retirés une seconde fois. Une stratégie qui finit en liquidités a gagné
    exactement la somme des résultats de ses positions."""
    rising = Operand(OperandKind.MOMENTUM, period=2)
    zero = Operand(OperandKind.CONSTANT, value=0.0)
    rules = StrategyRules(
        entry=(Condition(rising, Comparison.ABOVE, zero),),
        entry_match=Match.ALL,
        exit=(Condition(rising, Comparison.BELOW, zero),),
        exit_match=Match.ANY,
    )
    bars = closing_bars([10, 10, 11, 12, 11, 10, 10, 10])

    run = run_strategy(bars, 0, rules, CAPITAL, costs())
    performance = measure_performance(CAPITAL, run.equity, run.trades)
    metrics = compute_metrics(CAPITAL, run)

    assert run.equity[-1].quantity == 0
    assert performance.positions.closed_positions == 1
    best = performance.positions.best_position
    assert best is not None
    assert abs(best - (metrics.final_value - CAPITAL)) < Decimal("0.000001")
    assert max(performance.drawdown) == pytest.approx(metrics.max_drawdown)
