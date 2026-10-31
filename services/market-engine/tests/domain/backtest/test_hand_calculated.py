"""Backtests vérifiés à la main (Phase 5, test obligatoire ; fiches F-STR de docs/formules.md)."""

import math
from decimal import Decimal

import pytest

from app.domain.backtest.engine import TradeReason, run_strategy
from app.domain.backtest.library import BUY_AND_HOLD, find_template
from app.domain.backtest.metrics import annualized_return, compute_metrics
from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)
from floorlight_execution_model import OrderSide
from tests.domain.backtest.bars import bars_of, costs

CAPITAL = Decimal(10_000)


def buy_and_hold() -> StrategyRules:
    template = find_template(BUY_AND_HOLD)
    assert template is not None
    return template.build({})


def test_buy_and_hold_over_four_sessions_matches_the_hand_calculation() -> None:
    """Fourchette 20 pb, frais 10 pb, sans impact, 10 000 au départ.

    - Séance 1 : décision d'acheter à la clôture (100), rien n'est exécuté ; valeur 10 000.
    - Séance 2 : achat à l'ouverture. Prix acheteur 100 * (1 + 0,001) = 100,10.
      Quantité : 10 000 / (100,10 * 1,001) = 99,8 → 99 actions. Montant 99 * 100,10 = 9 909,90 ;
      frais 9 909,90 * 0,001 = 9,9099 ; reste 10 000 - 9 919,8099 = 80,1901.
      Valeur à la clôture (110) : 80,1901 + 99 * 110 = 10 970,1901.
    - Séance 3 : clôture 99 → 80,1901 + 9 801 = 9 881,1901.
    - Séance 4 : clôture 121 → 80,1901 + 11 979 = 12 059,1901.
    """
    bars = bars_of((100, 100), (100, 110), (110, 99), (99, 121))

    run = run_strategy(bars, 0, buy_and_hold(), CAPITAL, costs())
    metrics = compute_metrics(CAPITAL, run)

    assert [point.value for point in run.equity] == [
        Decimal("10000.00000000"),
        Decimal("10970.19010000"),
        Decimal("9881.19010000"),
        Decimal("12059.19010000"),
    ]
    [trade] = run.trades
    assert (trade.day, trade.side, trade.reason) == (bars[1].day, OrderSide.BUY, TradeReason.ENTRY)
    assert (trade.quantity, trade.price) == (Decimal(99), Decimal("100.10"))
    assert trade.commission == Decimal("9.90990000")
    # Coût de la fourchette : 99 * (100,10 - 100) = 9,90 ; aucun impact
    assert trade.spread_cost + trade.impact_cost == Decimal("9.90000000")
    assert metrics.final_value == Decimal("12059.19010000")
    assert metrics.total_return == pytest.approx(0.20591901)
    # Drawdown : du sommet 10 970,1901 au creux 9 881,1901 : 1 089 / 10 970,1901
    assert metrics.max_drawdown == pytest.approx(1089 / 10970.1901)
    assert metrics.trade_count == 1
    assert metrics.fees_paid == Decimal("9.90990000")
    assert metrics.execution_costs == Decimal("9.90000000")
    assert metrics.trading_days == 4


def test_a_signal_seen_at_the_close_is_executed_at_the_next_open() -> None:
    """Momentum sur 2 séances : la clôture de la séance 3 (12) dépasse celle de la séance 1 (10),
    la décision se prend à cette clôture et s'exécute à l'ouverture de la séance 4 (13), jamais
    au cours de clôture qui l'a déclenchée. Sans frais : 10 000 / 13 = 769,2 → 769 actions."""
    change = Operand(OperandKind.MOMENTUM, period=2)
    rules = StrategyRules(
        entry=(Condition(change, Comparison.ABOVE, Operand(OperandKind.CONSTANT, value=0.0)),),
        entry_match=Match.ALL,
        exit=(),
        exit_match=Match.ANY,
    )
    bars = bars_of((10, 10), (10, 10), (10, 12), (13, 13), (13, 14))

    run = run_strategy(bars, 0, rules, CAPITAL, costs(spread_bps="0", commission_bps="0"))

    [trade] = run.trades
    assert trade.day == bars[3].day
    assert trade.price == Decimal(13)
    assert trade.quantity == Decimal(769)


def test_a_stop_loss_is_judged_at_the_close_and_sold_at_the_next_open() -> None:
    """Entrée à 100 (sans frais), stop à 10 % : la clôture à 89 passe sous 90, vente à
    l'ouverture suivante (88)."""
    rules = StrategyRules(
        entry=(), entry_match=Match.ALL, exit=(), exit_match=Match.ANY, stop_loss=Decimal("0.1")
    )
    bars = bars_of((100, 100), (100, 95), (95, 89), (88, 87), (87, 120))

    run = run_strategy(bars, 0, rules, CAPITAL, costs(spread_bps="0", commission_bps="0"))

    assert [(trade.reason, trade.price) for trade in run.trades] == [
        (TradeReason.ENTRY, Decimal(100)),
        (TradeReason.STOP_LOSS, Decimal(88)),
    ]
    # Achat-conservation : pas de nouvelle entrée après la sortie ; 100 * 88 = 8 800 restent
    assert run.equity[-1].value == Decimal("8800.00000000")


def test_a_purchase_is_capped_by_the_daily_volume_and_not_completed_later() -> None:
    """Au plus 10 % d'un volume quotidien de 300 : 30 actions par séance. Avec 500 à 10, l'achat
    de 50 actions s'arrête à 30 ; le take-profit à 5 % (10,50) est dépassé à la clôture (11), les
    30 actions sont vendues à l'ouverture suivante (11)."""
    rules = StrategyRules(
        entry=(), entry_match=Match.ALL, exit=(), exit_match=Match.ANY, take_profit=Decimal("0.05")
    )
    bars = bars_of((10, 10), (10, 11), (11, 11), (11, 11))
    narrow = costs(spread_bps="0", commission_bps="0", max_participation="0.1", daily_volume="300")

    run = run_strategy(bars, 0, rules, Decimal(500), narrow)

    assert [(trade.side, trade.quantity, trade.reason) for trade in run.trades] == [
        (OrderSide.BUY, Decimal(30), TradeReason.ENTRY),
        (OrderSide.SELL, Decimal(30), TradeReason.TAKE_PROFIT),
    ]
    # 500 - 300 + 330 = 530
    assert run.equity[-1].value == Decimal("530.00000000")


def test_annualized_return_compounds_over_252_sessions() -> None:
    """+21 % en 126 séances (une demi-année) : 1,21² - 1 = 46,41 % par an."""
    assert annualized_return(0.21, 252) == pytest.approx(0.21)
    assert annualized_return(0.21, 126) == pytest.approx(0.4641)
    assert annualized_return(-1.0, 252) is None
    assert annualized_return(0.1, 0) is None
    assert math.isclose(annualized_return(-0.19, 504) or 0, -0.1, abs_tol=1e-12)
