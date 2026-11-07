"""Les règles d'une stratégie en français simple (ANA-04) : une seule rédaction, montrée dans le
constructeur, avec le résultat d'un backtest et dans son export PDF.

« Acheter quand la moyenne mobile simple sur 20 séances passe au-dessus de la moyenne mobile
simple sur 50 séances. »
"""

from decimal import Decimal

from app.domain.backtest.rules import (
    Comparison,
    Condition,
    Match,
    Operand,
    OperandKind,
    StrategyRules,
)

PERCENT = 100
# Séparateur des milliers de fr-FR : l'espace fine insécable (U+202F), comme Intl côté interface
THOUSANDS_SEPARATOR = chr(0x202F)
COMPARISONS = {
    Comparison.ABOVE: "est au-dessus",
    Comparison.BELOW: "est au-dessous",
    Comparison.CROSSES_ABOVE: "passe au-dessus",
    Comparison.CROSSES_BELOW: "passe au-dessous",
}


def describe_rules(rules: StrategyRules) -> list[str]:
    """Une phrase pour l'entrée, une pour la sortie, une par protection."""
    sentences = [_entry(rules), _exit(rules)]
    if rules.stop_loss is not None:
        sentences.append(
            f"Stop-loss : vendre si le cours clôture {_percent(rules.stop_loss)} sous le prix "
            "moyen d'entrée."
        )
    if rules.take_profit is not None:
        sentences.append(
            f"Take-profit : vendre si le cours clôture {_percent(rules.take_profit)} au-dessus "
            "du prix moyen d'entrée."
        )
    return sentences


def describe_condition(condition: Condition) -> str:
    left = describe_operand(condition.left, condition.left)
    right = describe_operand(condition.right, condition.left)
    return f"{left} {COMPARISONS[condition.comparison]} {_of(right)}"


def describe_operand(operand: Operand, compared_to: Operand) -> str:
    """Un nombre fixe s'écrit dans l'unité de ce à quoi il est comparé (5 % pour un momentum)."""
    match operand.kind:
        case OperandKind.PRICE:
            return "le cours de clôture"
        case OperandKind.SMA:
            return f"la moyenne mobile simple sur {operand.period} séances"
        case OperandKind.EMA:
            return f"la moyenne mobile exponentielle sur {operand.period} séances"
        case OperandKind.RSI:
            return f"le RSI sur {operand.period} séances"
        case OperandKind.MOMENTUM:
            return f"la variation sur {operand.period} séances"
        case OperandKind.BOLLINGER_UPPER | OperandKind.BOLLINGER_LOWER:
            side = "haute" if operand.kind is OperandKind.BOLLINGER_UPPER else "basse"
            width = french_number(operand.width or 0)
            return f"la bande {side} de Bollinger ({operand.period} séances, {width} écarts-types)"
        case OperandKind.CONSTANT:
            value = operand.value or 0.0
            if compared_to.kind is OperandKind.MOMENTUM:
                return f"{french_number(value * PERCENT)} %"
            return french_number(value)


def french_number(value: float) -> str:
    """1234.5 → « 1 234,5 » (espace fine) ; 20.0 → « 20 » : jusqu'à 4 décimales, sans zéros
    inutiles."""
    text = f"{value:,.4f}".rstrip("0").rstrip(".")
    return text.replace(",", THOUSANDS_SEPARATOR).replace(".", ",")


def _entry(rules: StrategyRules) -> str:
    if not rules.entry:
        return "Acheter le lendemain de la première séance, une seule fois."
    return f"Acheter quand {_conditions(rules.entry, rules.entry_match)}."


def _exit(rules: StrategyRules) -> str:
    if rules.exit:
        return f"Vendre quand {_conditions(rules.exit, rules.exit_match)}."
    if rules.stop_loss is None and rules.take_profit is None:
        return "Garder jusqu'à la fin de la période."
    return "Ne vendre qu'au stop-loss ou au take-profit."


def describe_conditions(conditions: tuple[Condition, ...], match: Match) -> str:
    return _conditions(conditions, match)


def _conditions(conditions: tuple[Condition, ...], match: Match) -> str:
    link = " et " if match is Match.ALL else " ou "
    return link.join(describe_condition(condition) for condition in conditions)


def _of(phrase: str) -> str:
    """« de » devant l'opérande de droite : du cours, de la moyenne, de 30."""
    if phrase.startswith("le "):
        return "du " + phrase.removeprefix("le ")
    return "de " + phrase


def _percent(fraction: Decimal) -> str:
    return f"{french_number(float(fraction * PERCENT))} %"
