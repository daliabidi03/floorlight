from decimal import Decimal

import pytest

from app.domain.backtest.description import THOUSANDS_SEPARATOR, describe_rules, french_number
from app.domain.backtest.library import TEMPLATES
from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)

PRICE = Operand(OperandKind.PRICE)


def template_sentences(template_id: str) -> list[str]:
    template = next(item for item in TEMPLATES if item.id == template_id)
    return describe_rules(template.build({}))


def test_the_library_reads_in_plain_french() -> None:
    assert template_sentences("buy-and-hold") == [
        "Acheter le lendemain de la première séance, une seule fois.",
        "Garder jusqu'à la fin de la période.",
    ]
    assert template_sentences("moving-average-crossover") == [
        "Acheter quand la moyenne mobile simple sur 20 séances est au-dessus de la moyenne "
        "mobile simple sur 50 séances.",
        "Vendre quand la moyenne mobile simple sur 20 séances est au-dessous de la moyenne "
        "mobile simple sur 50 séances.",
    ]
    assert template_sentences("rsi-reversal") == [
        "Acheter quand le RSI sur 14 séances est au-dessous de 30.",
        "Vendre quand le RSI sur 14 séances est au-dessus de 70.",
    ]
    assert template_sentences("mean-reversion") == [
        "Acheter quand le cours de clôture est au-dessous de la bande basse de Bollinger "
        "(20 séances, 2 écarts-types).",
        "Vendre quand le cours de clôture est au-dessus de la moyenne mobile simple sur 20 "
        "séances.",
    ]


def test_a_built_strategy_with_two_conditions_and_protections() -> None:
    change = Operand(OperandKind.MOMENTUM, period=60)
    rules = StrategyRules(
        entry=(
            Condition(PRICE, Comparison.CROSSES_ABOVE, Operand(OperandKind.EMA, period=50)),
            Condition(change, Comparison.ABOVE, Operand(OperandKind.CONSTANT, value=0.05)),
        ),
        entry_match=Match.ANY,
        exit=(),
        exit_match=Match.ANY,
        stop_loss=Decimal("0.05"),
        take_profit=Decimal("0.125"),
    )

    assert describe_rules(rules) == [
        "Acheter quand le cours de clôture passe au-dessus de la moyenne mobile exponentielle "
        "sur 50 séances ou la variation sur 60 séances est au-dessus de 5 %.",
        "Ne vendre qu'au stop-loss ou au take-profit.",
        "Stop-loss : vendre si le cours clôture 5 % sous le prix moyen d'entrée.",
        "Take-profit : vendre si le cours clôture 12,5 % au-dessus du prix moyen d'entrée.",
    ]


def test_de_and_le_contract_into_du() -> None:
    rules = StrategyRules(
        entry=(Condition(Operand(OperandKind.SMA, period=5), Comparison.CROSSES_BELOW, PRICE),),
        entry_match=Match.ALL,
        exit=(),
        exit_match=Match.ANY,
    )

    assert describe_rules(rules)[0] == (
        "Acheter quand la moyenne mobile simple sur 5 séances passe au-dessous du cours de clôture."
    )


@pytest.mark.parametrize(
    ("value", "text"),
    [
        (1234.5, f"1{THOUSANDS_SEPARATOR}234,5"),
        (20.0, "20"),
        (-2.5, "-2,5"),
        (0.0, "0"),
        (0.12345, "0,1235"),
    ],
)
def test_numbers_are_written_the_french_way(value: float, text: str) -> None:
    assert french_number(value) == text
