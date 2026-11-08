"""Une stratégie, sans code (ANA-04) : des conditions d'entrée et de sortie sur des indicateurs,
un stop-loss et un take-profit. La bibliothèque et le constructeur utilisent les mêmes règles.

Formules des indicateurs : F-ANA-01 (moyennes), F-ANA-02 (RSI), F-ANA-04 (Bollinger), F-STR-01
(momentum). Toutes sont causales : la valeur du jour t ne dépend que des cours jusqu'à t.
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass, replace
from decimal import Decimal
from enum import StrEnum

from app.domain.backtest.past import Cursor, PastSeries
from app.domain.indicators import Series, bollinger, ema, rsi, sma

MIN_PERIOD = 2
MAX_PERIOD = 250
MIN_WIDTH = 0.5
MAX_WIDTH = 4.0
# Stop-loss et take-profit : une fraction du prix d'entrée, entre 0,5 % et 90 %
MIN_PROTECTION = Decimal("0.005")
MAX_PROTECTION = Decimal("0.9")
MAX_CONDITIONS = 4


class OperandKind(StrEnum):
    PRICE = "PRICE"
    SMA = "SMA"
    EMA = "EMA"
    RSI = "RSI"
    MOMENTUM = "MOMENTUM"
    BOLLINGER_UPPER = "BOLLINGER_UPPER"
    BOLLINGER_LOWER = "BOLLINGER_LOWER"
    CONSTANT = "CONSTANT"


PERIODIC_KINDS = {
    OperandKind.SMA,
    OperandKind.EMA,
    OperandKind.RSI,
    OperandKind.MOMENTUM,
    OperandKind.BOLLINGER_UPPER,
    OperandKind.BOLLINGER_LOWER,
}
BAND_KINDS = {OperandKind.BOLLINGER_UPPER, OperandKind.BOLLINGER_LOWER}
# Noms des opérandes dans les messages d'erreur (une phrase en tête de message)
KIND_NAMES = {
    OperandKind.PRICE: "Cours de clôture",
    OperandKind.SMA: "Moyenne mobile simple",
    OperandKind.EMA: "Moyenne mobile exponentielle",
    OperandKind.RSI: "RSI",
    OperandKind.MOMENTUM: "Momentum",
    OperandKind.BOLLINGER_UPPER: "Bande haute de Bollinger",
    OperandKind.BOLLINGER_LOWER: "Bande basse de Bollinger",
    OperandKind.CONSTANT: "Nombre fixe",
}


@dataclass(frozen=True, slots=True)
class Operand:
    """Un côté d'une comparaison : le cours de clôture, un indicateur, ou un nombre fixe.

    - `period` : nombre de séances (moyennes, RSI, momentum, Bollinger) ;
    - `width` : nombre d'écarts-types (Bollinger) ;
    - `value` : le nombre d'une constante (ex. 30 pour « RSI sous 30 », 0 pour « momentum > 0 »).
    """

    kind: OperandKind
    period: int | None = None
    width: float | None = None
    value: float | None = None

    def __post_init__(self) -> None:
        name = KIND_NAMES[self.kind]
        if self.kind in PERIODIC_KINDS:
            if self.period is None or not MIN_PERIOD <= self.period <= MAX_PERIOD:
                raise ValueError(f"{name} : période entre {MIN_PERIOD} et {MAX_PERIOD} séances")
        elif self.period is not None:
            raise ValueError(f"{name} : pas de période")
        if self.kind in BAND_KINDS:
            if self.width is None or not MIN_WIDTH <= self.width <= MAX_WIDTH:
                raise ValueError(f"{name} : largeur entre 0,5 et 4 écarts-types")
        elif self.width is not None:
            raise ValueError(f"{name} : pas de largeur")
        if self.kind is OperandKind.CONSTANT:
            if self.value is None or not math.isfinite(self.value):
                raise ValueError("Nombre fixe : une valeur en chiffres")
        elif self.value is not None:
            raise ValueError(f"{name} : pas de valeur fixe")

    @property
    def lookback(self) -> int:
        """Séances d'historique nécessaires avant que l'indicateur soit défini."""
        if self.period is None:
            return 0
        # RSI et momentum comparent à la veille : une séance de plus
        extra = 1 if self.kind in (OperandKind.RSI, OperandKind.MOMENTUM) else 0
        return self.period + extra


class Comparison(StrEnum):
    ABOVE = "ABOVE"
    BELOW = "BELOW"
    CROSSES_ABOVE = "CROSSES_ABOVE"
    CROSSES_BELOW = "CROSSES_BELOW"


@dataclass(frozen=True, slots=True)
class Condition:
    left: Operand
    comparison: Comparison
    right: Operand

    def __post_init__(self) -> None:
        if self.left.kind is OperandKind.CONSTANT:
            raise ValueError("Le côté gauche d'une condition est le cours ou un indicateur")


class Match(StrEnum):
    """Toutes les conditions (ET) ou au moins une (OU)."""

    ALL = "ALL"
    ANY = "ANY"


@dataclass(frozen=True, slots=True)
class StrategyRules:
    """- `entry` vide : entrer dès le premier jour, une seule fois (achat-conservation) ;
    - `exit` vide : ne sortir que par le stop-loss ou le take-profit, s'il y en a ;
    - `stop_loss`, `take_profit` : fractions du prix moyen d'entrée (0,05 = 5 %)."""

    entry: tuple[Condition, ...]
    entry_match: Match
    exit: tuple[Condition, ...]
    exit_match: Match
    stop_loss: Decimal | None = None
    take_profit: Decimal | None = None

    def __post_init__(self) -> None:
        if len(self.entry) > MAX_CONDITIONS or len(self.exit) > MAX_CONDITIONS:
            raise ValueError(f"Au plus {MAX_CONDITIONS} conditions d'entrée et de sortie")
        for name, protection in (("stop-loss", self.stop_loss), ("take-profit", self.take_profit)):
            if protection is not None and not MIN_PROTECTION <= protection <= MAX_PROTECTION:
                raise ValueError(f"{name.capitalize()} : entre 0,5 % et 90 % du prix d'entrée")

    @property
    def lookback(self) -> int:
        operands = [
            operand
            for condition in (*self.entry, *self.exit)
            for operand in (condition.left, condition.right)
        ]
        return max((operand.lookback for operand in operands), default=0)


def compute_series(operand: Operand, closes: Sequence[float]) -> Series:
    """La série complète de l'opérande, calculée une fois par des fonctions causales."""
    match operand.kind:
        case OperandKind.PRICE:
            return list(closes)
        case OperandKind.CONSTANT:
            return [operand.value] * len(closes)
        case OperandKind.SMA:
            return sma(closes, _period(operand))
        case OperandKind.EMA:
            return ema(closes, _period(operand))
        case OperandKind.RSI:
            return rsi(closes, _period(operand))
        case OperandKind.MOMENTUM:
            return momentum(closes, _period(operand))
        case OperandKind.BOLLINGER_UPPER:
            return bollinger(closes, _period(operand), _width(operand)).upper
        case OperandKind.BOLLINGER_LOWER:
            return bollinger(closes, _period(operand), _width(operand)).lower


def momentum(closes: Sequence[float], period: int) -> Series:
    """Variation sur `period` séances, en fraction : C(t) / C(t - période) - 1 (F-STR-01)."""
    result: Series = [None] * len(closes)
    for index in range(period, len(closes)):
        result[index] = closes[index] / closes[index - period] - 1
    return result


class SignalBook:
    """Les séries d'une stratégie, lues à travers le curseur du moteur (jamais le futur)."""

    def __init__(self, rules: StrategyRules, closes: Sequence[float], cursor: Cursor) -> None:
        self._cursor = cursor
        self._series: dict[Operand, PastSeries] = {}
        for condition in (*rules.entry, *rules.exit):
            for operand in (condition.left, condition.right):
                if operand not in self._series:
                    self._series[operand] = PastSeries(compute_series(operand, closes), cursor)

    def series(self, operand: Operand) -> PastSeries:
        return self._series[operand]

    def holds(self, condition: Condition) -> bool:
        """La condition est-elle vraie à la clôture du jour de la décision ? Fausse tant qu'un de
        ses indicateurs n'est pas encore défini."""
        left = self.series(condition.left)
        right = self.series(condition.right)
        left_today, right_today = left.days_ago(0), right.days_ago(0)
        if left_today is None or right_today is None:
            return False
        match condition.comparison:
            case Comparison.ABOVE:
                return left_today > right_today
            case Comparison.BELOW:
                return left_today < right_today
            case Comparison.CROSSES_ABOVE | Comparison.CROSSES_BELOW:
                left_yesterday, right_yesterday = left.days_ago(1), right.days_ago(1)
                if left_yesterday is None or right_yesterday is None:
                    return False
                if condition.comparison is Comparison.CROSSES_ABOVE:
                    return left_yesterday <= right_yesterday and left_today > right_today
                return left_yesterday >= right_yesterday and left_today < right_today

    def matches(self, conditions: Sequence[Condition], match: Match) -> bool:
        results = [self.holds(condition) for condition in conditions]
        return all(results) if match is Match.ALL else any(results)


def _period(operand: Operand) -> int:
    if operand.period is None:
        raise ValueError(f"{KIND_NAMES[operand.kind]} : pas de période")
    return operand.period


def _width(operand: Operand) -> float:
    if operand.width is None:
        raise ValueError(f"{KIND_NAMES[operand.kind]} : pas de largeur")
    return operand.width


def with_common_protections(
    rules: StrategyRules, stop_loss: Decimal | None, take_profit: Decimal | None
) -> StrategyRules:
    """Les protections communes d'un backtest (B3, ADR-021 D11) : le stop-loss et le take-profit
    choisis pour tout le backtest s'appliquent à une stratégie qui n'a pas les siens ; ceux de la
    stratégie priment. Les bornes sont celles de toute protection (0,5 % à 90 %)."""
    return replace(
        rules,
        stop_loss=rules.stop_loss if rules.stop_loss is not None else stop_loss,
        take_profit=rules.take_profit if rules.take_profit is not None else take_profit,
    )


def first_duplicate(rules: Sequence[StrategyRules]) -> tuple[int, int] | None:
    """Les rangs (à partir de 1) des deux premières stratégies aux règles identiques, ou None.

    Deux stratégies aux mêmes règles se comportent pareil, quel que soit leur nom : les comparer ne
    montre rien (EXT-32).
    """
    for later, current in enumerate(rules):
        for earlier in range(later):
            if rules[earlier] == current:
                return earlier + 1, later + 1
    return None
