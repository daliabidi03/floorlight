import pytest

from app.domain.backtest.library import (
    BUY_AND_HOLD,
    MEAN_REVERSION,
    MOVING_AVERAGE_CROSSOVER,
    RSI_REVERSAL,
    TEMPLATES,
    find_template,
)
from app.domain.backtest.rules import Comparison, OperandKind, first_duplicate


def test_the_library_has_the_five_requested_strategies() -> None:
    assert [template.id for template in TEMPLATES] == [
        "buy-and-hold",
        "moving-average-crossover",
        "rsi-reversal",
        "momentum",
        "mean-reversion",
    ]
    for template in TEMPLATES:
        rules = template.build({})
        assert template.name
        assert template.description
        for parameter in template.parameters:
            assert parameter.minimum <= parameter.default <= parameter.maximum
        assert rules.lookback <= 251


def test_buy_and_hold_has_no_condition() -> None:
    template = find_template(BUY_AND_HOLD)
    assert template is not None

    rules = template.build({})

    assert (rules.entry, rules.exit, template.parameters) == ((), (), ())


def test_parameters_change_the_rules() -> None:
    template = find_template(MOVING_AVERAGE_CROSSOVER)
    assert template is not None

    rules = template.build({"fast": 10, "slow": 30})

    [entry] = rules.entry
    assert (entry.left.kind, entry.left.period) == (OperandKind.SMA, 10)
    assert (entry.comparison, entry.right.period) == (Comparison.ABOVE, 30)


def test_mean_reversion_buys_under_the_lower_band_and_sells_above_the_average() -> None:
    template = find_template(MEAN_REVERSION)
    assert template is not None

    rules = template.build({"period": 10, "width": 1.5})

    assert rules.entry[0].right.kind is OperandKind.BOLLINGER_LOWER
    assert rules.entry[0].right.width == 1.5
    assert (rules.exit[0].right.kind, rules.exit[0].right.period) == (OperandKind.SMA, 10)


@pytest.mark.parametrize(
    ("template_id", "values", "message"),
    [
        (MOVING_AVERAGE_CROSSOVER, {"fast": 50, "slow": 20}, "courte"),
        (MOVING_AVERAGE_CROSSOVER, {"fast": 1}, "Moyenne courte"),
        (RSI_REVERSAL, {"oversold": 50, "overbought": 50}, "survente"),
        (RSI_REVERSAL, {"lookback": 3}, "inconnu"),
    ],
)
def test_out_of_range_or_inconsistent_parameters_are_refused(
    template_id: str, values: dict[str, float], message: str
) -> None:
    template = find_template(template_id)
    assert template is not None

    with pytest.raises(ValueError, match=message):
        template.build(values)


def test_an_unknown_template_is_not_found() -> None:
    assert find_template("martingale") is None


def test_every_strategy_says_its_idea_when_it_works_and_when_it_fails() -> None:
    for template in TEMPLATES:
        for text in (template.description, template.works_when, template.fails_when):
            assert text.endswith("."), template.id
            assert len(text) > 30, template.id
        assert template.works_when != template.fails_when


def test_two_strategies_with_the_same_rules_are_a_duplicate_whatever_their_name() -> None:
    crossover = find_template("moving-average-crossover")
    assert crossover is not None
    default = crossover.build({})
    explicit = crossover.build({"fast": 20, "slow": 50})
    other = crossover.build({"fast": 10, "slow": 50})

    assert first_duplicate([default, other, explicit]) == (1, 3)
    assert first_duplicate([default, other]) is None
    assert first_duplicate([]) is None
