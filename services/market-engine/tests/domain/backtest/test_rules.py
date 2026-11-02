from decimal import Decimal

import pytest

from app.domain.backtest.past import Cursor
from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    SignalBook,
    StrategyRules,
    momentum,
    with_common_protections,
)

PRICE = Operand(OperandKind.PRICE)


def constant(value: float) -> Operand:
    return Operand(OperandKind.CONSTANT, value=value)


def evaluations(condition: Condition, closes: list[float]) -> list[bool]:
    """La condition jugée à chaque clôture, avec les seuls cours connus ce jour-là."""
    rules = StrategyRules(entry=(condition,), entry_match=Match.ALL, exit=(), exit_match=Match.ANY)
    cursor = Cursor()
    book = SignalBook(rules, closes, cursor)
    results = []
    for today in range(len(closes)):
        cursor.today = today
        results.append(book.holds(condition))
    return results


def test_above_and_below_compare_the_day_values() -> None:
    closes = [10.0, 12.0, 9.0]

    assert evaluations(Condition(PRICE, Comparison.ABOVE, constant(10)), closes) == [
        False,
        True,
        False,
    ]
    assert evaluations(Condition(PRICE, Comparison.BELOW, constant(10)), closes) == [
        False,
        False,
        True,
    ]


def test_a_cross_is_true_only_on_the_day_it_happens() -> None:
    closes = [9.0, 11.0, 12.0, 8.0, 7.0]

    assert evaluations(Condition(PRICE, Comparison.CROSSES_ABOVE, constant(10)), closes) == [
        False,
        True,
        False,
        False,
        False,
    ]
    assert evaluations(Condition(PRICE, Comparison.CROSSES_BELOW, constant(10)), closes) == [
        False,
        False,
        False,
        True,
        False,
    ]


def test_an_undefined_indicator_makes_the_condition_false() -> None:
    average = Operand(OperandKind.SMA, period=3)

    assert evaluations(Condition(PRICE, Comparison.BELOW, average), [10.0, 9.0, 1.0, 2.0]) == [
        False,
        False,
        True,
        True,
    ]


def test_all_needs_every_condition_any_needs_one() -> None:
    above = Condition(PRICE, Comparison.ABOVE, constant(10))
    below = Condition(PRICE, Comparison.BELOW, constant(20))
    rules = StrategyRules(entry=(above,), entry_match=Match.ALL, exit=(), exit_match=Match.ANY)
    book = SignalBook(
        StrategyRules(entry=(above, below), entry_match=Match.ALL, exit=(), exit_match=Match.ANY),
        [25.0],
        Cursor(),
    )

    assert not book.matches((above, below), Match.ALL)
    assert book.matches((above, below), Match.ANY)
    assert rules.lookback == 0


def test_momentum_is_the_change_over_the_period() -> None:
    """F-STR-01 sur 2 séances : 12 / 10 - 1 = +20 % ; 9 / 11 - 1 = -18,18 %."""
    assert momentum([10.0, 11.0, 12.0, 9.0], 2) == [
        None,
        None,
        pytest.approx(0.2),
        pytest.approx(-2 / 11),
    ]


@pytest.mark.parametrize(
    "build",
    [
        lambda: Operand(OperandKind.SMA),
        lambda: Operand(OperandKind.SMA, period=1),
        lambda: Operand(OperandKind.RSI, period=251),
        lambda: Operand(OperandKind.PRICE, period=5),
        lambda: Operand(OperandKind.BOLLINGER_LOWER, period=20),
        lambda: Operand(OperandKind.BOLLINGER_LOWER, period=20, width=5),
        lambda: Operand(OperandKind.SMA, period=20, width=2),
        lambda: Operand(OperandKind.CONSTANT),
        lambda: Operand(OperandKind.PRICE, value=3),
        lambda: Condition(constant(1), Comparison.ABOVE, PRICE),
        lambda: StrategyRules((), Match.ALL, (), Match.ANY, stop_loss=Decimal("0.001")),
        lambda: StrategyRules((), Match.ALL, (), Match.ANY, take_profit=Decimal("0.95")),
        lambda: StrategyRules(
            tuple(Condition(PRICE, Comparison.ABOVE, constant(value)) for value in range(5)),
            Match.ALL,
            (),
            Match.ANY,
        ),
    ],
)
def test_invalid_rules_are_refused(build: object) -> None:
    assert callable(build)
    with pytest.raises(ValueError):
        build()


def test_the_lookback_covers_the_longest_indicator() -> None:
    fast = Operand(OperandKind.SMA, period=20)
    slow = Operand(OperandKind.SMA, period=50)
    index = Operand(OperandKind.RSI, period=14)
    rules = StrategyRules(
        entry=(Condition(fast, Comparison.ABOVE, slow),),
        entry_match=Match.ALL,
        exit=(Condition(index, Comparison.ABOVE, constant(70)),),
        exit_match=Match.ANY,
    )

    assert rules.lookback == 50
    assert index.lookback == 15


def test_common_protections_fill_only_the_ones_a_strategy_lacks() -> None:
    own_stop = StrategyRules((), Match.ALL, (), Match.ANY, stop_loss=Decimal("0.03"))

    protected = with_common_protections(own_stop, Decimal("0.05"), Decimal("0.10"))

    # Le stop-loss de la stratégie prime ; le take-profit commun comble celui qui manque
    assert (protected.stop_loss, protected.take_profit) == (Decimal("0.03"), Decimal("0.10"))
    unchanged = with_common_protections(own_stop, None, None)
    assert (unchanged.stop_loss, unchanged.take_profit) == (Decimal("0.03"), None)


def test_common_protections_keep_the_bounds_of_any_protection() -> None:
    plain = StrategyRules((), Match.ALL, (), Match.ANY)
    with pytest.raises(ValueError):
        with_common_protections(plain, Decimal("0.001"), None)
