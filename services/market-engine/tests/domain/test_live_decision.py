"""La décision en direct (EXT-16, F-EXT-08) : la même que celle du backtest, dite en français."""

from decimal import Decimal

import pytest

from app.domain.backtest.engine import DailyBar, run_strategy
from app.domain.backtest.library import find_template
from app.domain.backtest.live import HOLD_REASON, live_decision
from app.domain.backtest.rules import StrategyRules
from tests.domain.backtest.bars import closing_bars, costs

CAPITAL = Decimal(10_000)


def crossover() -> StrategyRules:
    template = find_template("moving-average-crossover")
    assert template is not None
    return template.build({"fast": 2, "slow": 5})


def rising_then_falling() -> list[Decimal]:
    return [Decimal(value) for value in (100, 99, 98, 97, 96, 100, 105, 110, 115, 110, 100, 90, 80)]


def test_the_crossing_of_the_averages_buys_and_says_why() -> None:
    # À la clôture : moyenne à 2 séances (100 + 105) / 2 = 102,5, à 5 séances 496 / 5 = 99,2
    closes = [Decimal(value) for value in (100, 99, 98, 97, 96, 100, 105)]

    decision = live_decision(crossover(), closes, Decimal(0), None, False)

    assert decision.action == "BUY"
    assert decision.reason.startswith("Acheté parce que")
    assert "moyenne mobile simple sur 2 séances" in decision.reason


def test_a_held_position_sells_when_the_averages_cross_back() -> None:
    closes = rising_then_falling()

    decision = live_decision(crossover(), closes, Decimal(10), Decimal(100), True)

    assert decision.action == "SELL"
    assert decision.reason.startswith("Vendu parce que")


def test_nothing_happens_when_no_condition_holds() -> None:
    closes = [Decimal(value) for value in (100, 99, 98, 97, 96)]

    decision = live_decision(crossover(), closes, Decimal(0), None, False)

    assert decision.action == "HOLD"
    assert decision.reason == HOLD_REASON


def test_a_stop_loss_comes_before_the_rules() -> None:
    rules = crossover()
    protected = StrategyRules(
        entry=rules.entry,
        entry_match=rules.entry_match,
        exit=rules.exit,
        exit_match=rules.exit_match,
        stop_loss=Decimal("0.05"),
    )

    decision = live_decision(
        protected, [Decimal(100), Decimal(94)], Decimal(10), Decimal(100), True
    )

    assert decision.action == "SELL"
    assert "stop-loss" in decision.reason


def test_buy_and_hold_enters_once() -> None:
    template = find_template("buy-and-hold")
    assert template is not None
    rules = template.build({})

    first = live_decision(rules, [Decimal(100)], Decimal(0), None, False)
    later = live_decision(rules, [Decimal(100)], Decimal(0), None, True)

    assert first.action == "BUY"
    assert later.action == "HOLD"


def bars_of(closes: list[Decimal]) -> list[DailyBar]:
    return closing_bars([float(close) for close in closes])


@pytest.mark.parametrize("cut", range(5, 13))
def test_the_live_decision_is_the_backtest_decision(cut: int) -> None:
    """Rejouer le backtest puis demander la décision du jour : les deux tombent d'accord."""
    closes = rising_then_falling()[:cut]
    rules = crossover()
    run = run_strategy(bars_of(closes), 0, rules, CAPITAL, costs())
    quantity = run.equity[-1].quantity
    entry = run.trades[-1].price if run.trades else None

    decision = live_decision(rules, closes, quantity, entry, bool(run.trades))

    longer = [*closes, closes[-1]]
    replay = run_strategy(bars_of(longer), 0, rules, CAPITAL, costs())
    has_traded_next_day = len(replay.trades) > len(run.trades)
    assert (decision.action != "HOLD") == has_traded_next_day
