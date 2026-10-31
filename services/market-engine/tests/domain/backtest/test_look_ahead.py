"""Aucun biais d'anticipation (Phase 5, test obligatoire ; ADR-021).

1. Une décision ne change pas quand les cours qui la suivent changent : vérifié pour chaque
   stratégie de la bibliothèque, sur des historiques et des futurs tirés au hasard.
2. Ce contrôle échoue bien quand une stratégie lit le futur : un indicateur qui triche (cours
   du surlendemain) le fait échouer.
3. Une règle qui demande une valeur postérieure au jour de la décision lève `LookAheadError`.
4. Chaque indicateur est causal : sa valeur du jour t est la même, que l'on connaisse ou non la
   suite.
"""

from collections.abc import Sequence
from decimal import Decimal

import pytest
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from app.domain.backtest import rules as rules_module
from app.domain.backtest.engine import run_strategy
from app.domain.backtest.library import TEMPLATES
from app.domain.backtest.past import Cursor, LookAheadError, PastSeries
from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    SignalBook,
    StrategyRules,
    compute_series,
)
from app.domain.indicators import Series
from tests.domain.backtest.bars import closing_bars, costs

CAPITAL = Decimal(10_000)
# Petites périodes : des signaux apparaissent dans des historiques courts
SHORT_PARAMETERS: dict[str, dict[str, float]] = {
    "buy-and-hold": {},
    "moving-average-crossover": {"fast": 3, "slow": 8},
    "rsi-reversal": {"period": 5, "oversold": 40, "overbought": 60},
    "momentum": {"period": 5},
    "mean-reversion": {"period": 5, "width": 1},
}
daily_moves = st.floats(min_value=-0.06, max_value=0.06, allow_nan=False)


def prices_from(moves: Sequence[float]) -> list[float]:
    closes = [100.0]
    for move in moves:
        closes.append(round(closes[-1] * (1 + move), 2))
    return closes


def assert_ignores_the_future(
    rules: StrategyRules, closes: list[float], cut: int, future: list[float]
) -> None:
    """Jusqu'à la séance `cut - 1`, valeur et exécutions sont les mêmes, que l'on connaisse ou
    non les cours suivants."""
    known = closing_bars(closes[:cut])
    with_future = closing_bars(closes[:cut] + future)
    short = run_strategy(known, 0, rules, CAPITAL, costs())
    long = run_strategy(with_future, 0, rules, CAPITAL, costs())
    last_known_day = known[-1].day
    assert long.equity[:cut] == short.equity
    assert [trade for trade in long.trades if trade.day <= last_known_day] == list(short.trades)


@pytest.mark.parametrize("template", TEMPLATES, ids=lambda template: template.id)
@settings(max_examples=40, deadline=None, suppress_health_check=[HealthCheck.too_slow])
@given(
    moves=st.lists(daily_moves, min_size=40, max_size=90),
    future_moves=st.lists(daily_moves, min_size=1, max_size=20),
    cut_share=st.floats(min_value=0.3, max_value=0.95),
)
def test_no_library_strategy_depends_on_the_future(
    template: object, moves: list[float], future_moves: list[float], cut_share: float
) -> None:
    assert template in TEMPLATES
    strategy = next(item for item in TEMPLATES if item is template)
    closes = prices_from(moves)
    cut = max(2, int(len(closes) * cut_share))
    future = prices_from(future_moves)[1:]
    rules = strategy.build(SHORT_PARAMETERS[strategy.id])

    assert_ignores_the_future(rules, closes, cut, future)


def test_the_check_fails_when_an_indicator_reads_the_future(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Un « cours » qui triche : la valeur du jour t est la clôture du jour t + 2."""
    honest = rules_module.compute_series

    def cheating(operand: Operand, closes: Sequence[float]) -> Series:
        if operand.kind is OperandKind.PRICE:
            return [*closes[2:], closes[-1], closes[-1]]
        return honest(operand, closes)

    monkeypatch.setattr(rules_module, "compute_series", cheating)
    rules = StrategyRules(
        entry=(
            Condition(
                Operand(OperandKind.PRICE),
                Comparison.ABOVE,
                Operand(OperandKind.CONSTANT, value=15.0),
            ),
        ),
        entry_match=Match.ALL,
        exit=(),
        exit_match=Match.ANY,
    )
    # Cours plats à 10, puis un bond à 20 au premier jour inconnu
    with pytest.raises(AssertionError):
        assert_ignores_the_future(rules, [10.0] * 20, 20, [20.0, 20.0])


def test_a_rule_asking_for_tomorrow_stops_the_backtest(monkeypatch: pytest.MonkeyPatch) -> None:
    def peeking(self: SignalBook, condition: Condition) -> bool:
        tomorrow = self.series(condition.left).days_ago(-1)
        return tomorrow is not None

    monkeypatch.setattr(SignalBook, "holds", peeking)
    rules = StrategyRules(
        entry=(
            Condition(
                Operand(OperandKind.PRICE), Comparison.ABOVE, Operand(OperandKind.CONSTANT, value=0)
            ),
        ),
        entry_match=Match.ALL,
        exit=(),
        exit_match=Match.ANY,
    )

    with pytest.raises(LookAheadError):
        run_strategy(closing_bars([10.0] * 5), 0, rules, CAPITAL, costs())


def test_a_past_series_reads_today_and_before_never_after() -> None:
    cursor = Cursor(today=2)
    series = PastSeries([1.0, 2.0, 3.0, 4.0], cursor)

    assert series.days_ago(0) == 3.0
    assert series.days_ago(2) == 1.0
    assert series.days_ago(5) is None
    with pytest.raises(LookAheadError):
        series.on(3)
    with pytest.raises(LookAheadError):
        series.days_ago(-1)
    cursor.today = 3
    assert series.on(3) == 4.0


OPERANDS = [
    Operand(OperandKind.PRICE),
    Operand(OperandKind.SMA, period=5),
    Operand(OperandKind.EMA, period=5),
    Operand(OperandKind.RSI, period=5),
    Operand(OperandKind.MOMENTUM, period=5),
    Operand(OperandKind.BOLLINGER_UPPER, period=5, width=2),
    Operand(OperandKind.BOLLINGER_LOWER, period=5, width=2),
]


@pytest.mark.parametrize("operand", OPERANDS, ids=lambda operand: operand.kind.value)
@settings(max_examples=40, deadline=None)
@given(moves=st.lists(daily_moves, min_size=10, max_size=60), cut_share=st.floats(0.1, 1.0))
def test_every_indicator_is_causal(operand: Operand, moves: list[float], cut_share: float) -> None:
    closes = prices_from(moves)
    cut = max(1, int(len(closes) * cut_share))

    assert compute_series(operand, closes[:cut]) == compute_series(operand, closes)[:cut]
