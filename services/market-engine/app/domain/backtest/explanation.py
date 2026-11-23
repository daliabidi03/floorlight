"""Le rapport expliqué d'une stratégie backtestée (EXT-34) : chaque phrase est calculée à partir du
résultat, jamais rédigée à l'avance avec des chiffres.

Six parties : la comparaison à l'achat-conservation, la meilleure et la pire opération, les mois
décisifs, l'effet des frais, l'origine de la plus forte baisse et une conclusion en langage simple,
tirée d'une règle écrite (`conclusion_of`). Formules : F-STR-09 à F-STR-12 (docs/formules.md).
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_EVEN, Decimal
from typing import Protocol

from app.domain.backtest.description import THOUSANDS_SEPARATOR
from app.domain.backtest.engine import EquityPoint, Trade
from app.domain.backtest.library import BUY_AND_HOLD
from app.domain.backtest.metrics import BacktestMetrics
from floorlight_execution_model import OrderSide

PERCENT = 100
# Le signe moins typographique (U+2212), comme Intl côté interface
MINUS_SIGN = chr(0x2212)
CENT = Decimal("0.01")
# En dessous d'un point d'écart, deux rendements sont dits « proches » (conclusion)
CLOSE_RETURN_POINTS = 1.0
MONTHS = (
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
)


class ExplainedRun(Protocol):
    """Ce qu'il faut d'une stratégie backtestée pour l'expliquer."""

    @property
    def name(self) -> str: ...

    @property
    def metrics(self) -> BacktestMetrics: ...

    @property
    def equity(self) -> tuple[EquityPoint, ...]: ...

    @property
    def trades(self) -> tuple[Trade, ...]: ...


class KeyedRun(ExplainedRun, Protocol):
    """Une stratégie d'un backtest : sa clé (s1, s2…) et son modèle de la bibliothèque."""

    @property
    def key(self) -> str: ...

    @property
    def template_id(self) -> str | None: ...


@dataclass(frozen=True, slots=True)
class ExplanationSection:
    title: str
    sentences: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class RoundTrip:
    """Une position ouverte puis refermée ; résultat net de tous les coûts (F-STR-09)."""

    entry_day: date
    exit_day: date
    entry_price: Decimal
    exit_price: Decimal
    result: Decimal
    # Vrai si cette vente ramène la position à zéro (une position peut se vendre en plusieurs fois)
    is_closing: bool


@dataclass(frozen=True, slots=True)
class Drawdown:
    """La plus forte baisse depuis un sommet (F-STR-11) ; `recovery_day` None : jamais reprise."""

    depth: float
    peak_day: date
    trough_day: date
    recovery_day: date | None
    is_invested_at_trough: bool


def explain_backtest(
    strategies: Sequence[KeyedRun], initial_capital: Decimal, currency: str
) -> dict[str, tuple[ExplanationSection, ...]]:
    """Le rapport de chaque stratégie, comparée à l'achat-conservation du même backtest s'il y en a
    un ; l'achat-conservation lui-même est la référence."""
    reference = next(
        (strategy for strategy in strategies if strategy.template_id == BUY_AND_HOLD), None
    )
    return {
        strategy.key: explain_strategy(
            strategy, None if strategy is reference else reference, initial_capital, currency
        )
        for strategy in strategies
    }


def explain_strategy(
    run: ExplainedRun, reference: ExplainedRun | None, initial_capital: Decimal, currency: str
) -> tuple[ExplanationSection, ...]:
    """Le rapport d'une stratégie ; `reference` est l'achat-conservation du même backtest, s'il y
    en a un et qu'il ne s'agit pas de cette stratégie elle-même."""
    return (
        ExplanationSection("Face à l'achat-conservation", _comparison(run, reference)),
        ExplanationSection("Meilleure et pire opération", _round_trips_text(run, currency)),
        ExplanationSection("Périodes décisives", _months_text(run, initial_capital)),
        ExplanationSection("Effet des frais", _costs_text(run, initial_capital, currency)),
        ExplanationSection("Origine de la plus forte baisse", _drawdown_text(run)),
        ExplanationSection("En bref", (conclusion_of(run, reference),)),
    )


# --- Calculs -----------------------------------------------------------------------------------


def round_trips(trades: Sequence[Trade]) -> list[RoundTrip]:
    """Les positions refermées, au coût moyen : achats et ventes appariés dans l'ordre
    (F-STR-09).

    Le montant d'une exécution est au prix exécuté, fourchette et impact déjà compris : seul le
    courtage s'y ajoute, comme dans les liquidités du backtest (EXT-237 : la fourchette et
    l'impact étaient comptés une seconde fois)."""
    closed: list[RoundTrip] = []
    quantity = Decimal(0)
    cost = Decimal(0)
    opened: date | None = None
    for trade in trades:
        if trade.side is OrderSide.BUY:
            opened = opened or trade.day
            quantity += trade.quantity
            cost += trade.notional + trade.commission
            continue
        if quantity <= 0 or opened is None:
            continue
        sold = min(trade.quantity, quantity)
        average = cost / quantity
        share = sold / trade.quantity
        closed.append(
            RoundTrip(
                entry_day=opened,
                exit_day=trade.day,
                entry_price=average,
                exit_price=trade.price,
                result=(trade.notional - trade.commission) * share - average * sold,
                is_closing=sold == quantity,
            )
        )
        quantity -= sold
        cost -= average * sold
        if quantity <= 0:
            quantity, cost, opened = Decimal(0), Decimal(0), None
    return closed


def monthly_changes(
    equity: Sequence[EquityPoint], initial_capital: Decimal
) -> list[tuple[date, float]]:
    """La variation de chaque mois, de la valeur de fin du mois précédent à la sienne (F-STR-10)."""
    month_ends: dict[tuple[int, int], EquityPoint] = {}
    for point in equity:
        month_ends[(point.day.year, point.day.month)] = point
    changes: list[tuple[date, float]] = []
    previous = initial_capital
    for point in month_ends.values():
        if previous > 0:
            changes.append((point.day, float(point.value / previous) - 1))
        previous = point.value
    return changes


def deepest_drawdown(equity: Sequence[EquityPoint]) -> Drawdown | None:
    """La plus forte baisse depuis un sommet, et quand la valeur l'a retrouvé (F-STR-11)."""
    if not equity:
        return None
    peak = equity[0]
    worst: tuple[float, EquityPoint, EquityPoint] | None = None
    for point in equity:
        if point.value > peak.value:
            peak = point
        depth = float(1 - point.value / peak.value) if peak.value > 0 else 0.0
        if depth > 0 and (worst is None or depth > worst[0]):
            worst = (depth, peak, point)
    if worst is None:
        return None
    depth, top, bottom = worst
    recovery = next(
        (point.day for point in equity if point.day > bottom.day and point.value >= top.value),
        None,
    )
    return Drawdown(depth, top.day, bottom.day, recovery, bottom.quantity > 0)


def conclusion_of(run: ExplainedRun, reference: ExplainedRun | None) -> str:
    """La règle écrite de la conclusion (F-STR-12) : rendement d'abord, à un point près, puis la
    plus forte baisse ; sur le passé, jamais une promesse."""
    caution = " Sur le passé seulement : ce n'est pas une promesse pour l'avenir."
    if reference is None:
        return (
            f"{run.name} finit à {_signed_percent(run.metrics.total_return)}, avec une plus forte "
            f"baisse de {_percent(run.metrics.max_drawdown)}.{caution}"
        )
    gap = (run.metrics.total_return - reference.metrics.total_return) * PERCENT
    is_safer = run.metrics.max_drawdown < reference.metrics.max_drawdown
    if abs(gap) < CLOSE_RETURN_POINTS:
        verdict = "a rapporté à peu près autant que garder le titre" + (
            ", avec des baisses moins fortes." if is_safer else ", sans mieux protéger le capital."
        )
    elif gap > 0:
        verdict = (
            "a fait mieux que garder le titre, avec des baisses moins fortes."
            if is_safer
            else "a rapporté plus que garder le titre, au prix de baisses plus fortes."
        )
    else:
        verdict = (
            "a moins rapporté que garder le titre, mais a mieux protégé le capital dans les "
            "baisses."
            if is_safer
            else "a fait moins bien que garder le titre, sur le rendement comme sur les baisses."
        )
    return f"{run.name} {verdict}{caution}"


# --- Phrases -----------------------------------------------------------------------------------


def _comparison(run: ExplainedRun, reference: ExplainedRun | None) -> tuple[str, ...]:
    if reference is None:
        return (
            "C'est la référence de la comparaison : acheter le premier jour et garder jusqu'au "
            f"bout donne {_signed_percent(run.metrics.total_return)}.",
        )
    gap = (run.metrics.total_return - reference.metrics.total_return) * PERCENT
    direction = "de plus" if gap >= 0 else "de moins"
    return (
        f"{run.name} finit à {_signed_percent(run.metrics.total_return)}, contre "
        f"{_signed_percent(reference.metrics.total_return)} pour l'achat-conservation : "
        f"{_number(abs(gap), 1)} point{'s' if abs(gap) >= 2 else ''} {direction}.",
        f"Sa plus forte baisse est de {_percent(run.metrics.max_drawdown)}, contre "
        f"{_percent(reference.metrics.max_drawdown)} en gardant le titre.",
    )


def _round_trips_text(run: ExplainedRun, currency: str) -> tuple[str, ...]:
    trips = round_trips(run.trades)
    if not trips:
        return ("Aucune position n'a été refermée pendant la période : rien à départager.",)
    best = max(trips, key=lambda trip: trip.result)
    worst = min(trips, key=lambda trip: trip.result)
    winners = sum(1 for trip in trips if trip.result > 0)
    sentences = [
        f"{_count(len(trips), 'position refermée', 'positions refermées')}, dont "
        f"{_count(winners, 'gagnante', 'gagnantes')}.",
        f"Meilleure opération : achetée le {_day(best.entry_day)} à {_money(best.entry_price)}, "
        f"revendue le {_day(best.exit_day)} à {_money(best.exit_price)}, "
        f"{_signed_money(best.result, currency)} après frais.",
    ]
    if worst is not best:
        sentences.append(
            f"Pire opération : achetée le {_day(worst.entry_day)} à {_money(worst.entry_price)}, "
            f"revendue le {_day(worst.exit_day)} à {_money(worst.exit_price)}, "
            f"{_signed_money(worst.result, currency)} après frais."
        )
    return tuple(sentences)


def _months_text(run: ExplainedRun, initial_capital: Decimal) -> tuple[str, ...]:
    changes = monthly_changes(run.equity, initial_capital)
    if len(changes) < 2:
        return ("La période est trop courte pour comparer des mois entre eux.",)
    best = max(changes, key=lambda item: item[1])
    worst = min(changes, key=lambda item: item[1])
    return (
        f"Le mois le plus favorable : {_month(best[0])} ({_signed_percent(best[1])}) ; "
        f"le plus défavorable : {_month(worst[0])} ({_signed_percent(worst[1])}).",
    )


def _costs_text(run: ExplainedRun, initial_capital: Decimal, currency: str) -> tuple[str, ...]:
    metrics = run.metrics
    costs = metrics.fees_paid + metrics.execution_costs
    if costs <= 0:
        return ("Aucun frais : la stratégie n'a passé aucun ordre.",)
    without_costs = float((metrics.final_value + costs) / initial_capital) - 1
    return (
        f"Courtage ({_money(metrics.fees_paid)} {currency}) et coûts d'exécution "
        f"({_money(metrics.execution_costs)} {currency}) : {_money(costs)} {currency} pour "
        f"{metrics.trade_count} ordre{'s' if metrics.trade_count > 1 else ''}, soit "
        f"{_percent(float(costs / initial_capital))} du capital de départ.",
        f"Sans eux, le rendement aurait été d'environ {_signed_percent(without_costs)} au lieu "
        f"de {_signed_percent(metrics.total_return)}.",
    )


def _drawdown_text(run: ExplainedRun) -> tuple[str, ...]:
    drawdown = deepest_drawdown(run.equity)
    if drawdown is None:
        return ("La valeur n'a jamais reculé sous un sommet précédent.",)
    exposure = (
        "la stratégie était alors investie"
        if drawdown.is_invested_at_trough
        else "la stratégie était alors en liquidités"
    )
    recovery = (
        f"la valeur a retrouvé son sommet le {_day(drawdown.recovery_day)}"
        if drawdown.recovery_day is not None
        else "la valeur n'avait pas retrouvé son sommet à la fin de la période"
    )
    return (
        f"La plus forte baisse, {_percent(drawdown.depth)}, va du sommet du "
        f"{_day(drawdown.peak_day)} au creux du {_day(drawdown.trough_day)} ; {exposure}.",
        f"Ensuite, {recovery}.",
    )


# --- Écriture en français ----------------------------------------------------------------------


def _number(value: float, decimals: int) -> str:
    text = f"{value:,.{decimals}f}"
    return text.replace(",", THOUSANDS_SEPARATOR).replace(".", ",")


def _percent(fraction: float) -> str:
    return f"{_number(fraction * PERCENT, 1)} %"


def _signed_percent(fraction: float) -> str:
    sign = "+" if fraction >= 0 else MINUS_SIGN
    return f"{sign}{_number(abs(fraction) * PERCENT, 1)} %"


def _money(amount: Decimal) -> str:
    return _number(float(amount.quantize(CENT, rounding=ROUND_HALF_EVEN)), 2)


def _signed_money(amount: Decimal, currency: str) -> str:
    sign = "+" if amount >= 0 else MINUS_SIGN
    return f"{sign}{_money(abs(amount))} {currency}"


def _count(count: int, one: str, many: str) -> str:
    return f"{count} {one if count <= 1 else many}"


def _day(day: date) -> str:
    return day.strftime("%d/%m/%Y")


def _month(day: date) -> str:
    return f"{MONTHS[day.month - 1]} {day.year}"
