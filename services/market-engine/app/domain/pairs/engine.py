"""Simulation du trading de paires, jour par jour, sans biais d'anticipation (FOR-04 ; ADR-024 D4).

Fiche : docs/formules.md, F-STR-08.

Mêmes règles de temps que le backtest d'un instrument (ADR-021 D2) : la décision se prend à la
**clôture** de la séance t avec l'écart réduit de ce jour-là, l'ordre s'exécute à l'**ouverture**
de t + 1 par le modèle d'exécution unique, jambe par jambe.

- Écart trop grand (z ≥ seuil d'entrée) : A est cher face à B ; on vend A et on achète B.
- Écart trop petit (z ≤ -seuil) : on achète A et on vend B.
- Sortie quand l'écart est revenu près de sa moyenne (|z| ≤ seuil de sortie), arrêt quand il
  s'emballe dans le mauvais sens (|z| ≥ seuil d'arrêt). Après un arrêt, aucune entrée tant que
  l'écart n'est pas revenu près de sa moyenne : sinon la paire rentrerait et s'arrêterait chaque
  jour tant que le lien reste rompu.
- Taille : la moitié de la valeur du portefeuille sur A, et bêta fois ce montant sur B, en lots
  entiers. Ventes à découvert permises, sans dépôt de garantie ni coût d'emprunt (dit à l'écran).

La dernière séance ne décide plus rien ; une position encore ouverte reste valorisée au dernier
cours.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from enum import StrEnum

from app.domain.backtest.engine import (
    AMOUNT_QUANTUM,
    BASIS_POINTS_PER_UNIT,
    HALF,
    MAX_SIZING_ATTEMPTS,
    InstrumentCosts,
    market_at,
    market_fill,
    whole_lots,
)
from app.domain.pairs.model import PairModel, PairRules
from floorlight_execution_model import Fill, OrderSide

# Part de la valeur du portefeuille placée sur A à l'ouverture d'une position, et sur chaque
# instrument dans la référence achat-conservation
LEG_SHARE = Decimal("0.5")


@dataclass(frozen=True, slots=True)
class PairBar:
    """Une séance commune aux deux instruments."""

    day: date
    open_a: Decimal
    close_a: Decimal
    open_b: Decimal
    close_b: Decimal


class Leg(StrEnum):
    A = "A"
    B = "B"


class PairReason(StrEnum):
    ENTRY = "ENTRY"  # ouverture d'une position sur l'écart
    EXIT = "EXIT"  # retour de l'écart près de sa moyenne
    STOP = "STOP"  # écart qui s'emballe : le lien semble rompu
    HOLD = "HOLD"  # achat de la référence achat-conservation


class SpreadPosition(StrEnum):
    FLAT = "FLAT"
    LONG = "LONG"  # A acheté, B vendu : on parie que l'écart remonte
    SHORT = "SHORT"  # A vendu, B acheté : on parie que l'écart redescend


@dataclass(frozen=True, slots=True)
class PairTrade:
    """Une exécution d'une jambe ; montants dans la devise commune des deux instruments."""

    day: date
    leg: Leg
    side: OrderSide
    reason: PairReason
    quantity: Decimal
    price: Decimal
    notional: Decimal
    commission: Decimal
    spread_cost: Decimal
    impact_cost: Decimal


@dataclass(frozen=True, slots=True)
class PairPoint:
    """Une séance : valeur à la clôture, liquidités, quantités (négatives : vendues à découvert)
    et écart réduit de ce jour-là."""

    day: date
    value: Decimal
    cash: Decimal
    quantity_a: Decimal
    quantity_b: Decimal
    z_score: float


@dataclass(frozen=True, slots=True)
class PairRun:
    equity: tuple[PairPoint, ...]
    trades: tuple[PairTrade, ...]


@dataclass(frozen=True, slots=True)
class PairCosts:
    a: InstrumentCosts
    b: InstrumentCosts


@dataclass(slots=True)
class _Book:
    cash: Decimal
    quantity_a: Decimal = Decimal(0)
    quantity_b: Decimal = Decimal(0)
    trades: list[PairTrade] = field(default_factory=list)

    def value(self, price_a: Decimal, price_b: Decimal) -> Decimal:
        total = self.cash + self.quantity_a * price_a + self.quantity_b * price_b
        return total.quantize(AMOUNT_QUANTUM)

    @property
    def is_flat(self) -> bool:
        return self.quantity_a == 0 and self.quantity_b == 0


@dataclass(frozen=True, slots=True)
class _Order:
    target: SpreadPosition
    reason: PairReason


def run_pairs(
    bars: Sequence[PairBar],
    start: int,
    model: PairModel,
    rules: PairRules,
    capital: Decimal,
    costs: PairCosts,
    on_day: Callable[[int, int], None] | None = None,
) -> PairRun:
    """Simule la paire de `bars[start]` (dernière séance de formation, première décision) à la
    dernière séance ; le modèle vient des séances jusqu'à `start` seulement."""
    if not 0 <= start < len(bars):
        raise ValueError("la première séance doit être dans l'historique")
    book = _Book(cash=capital)
    position = SpreadPosition.FLAT
    # Après un arrêt, aucune entrée tant que l'écart n'est pas revenu près de sa moyenne
    is_armed = True
    equity: list[PairPoint] = []
    pending: _Order | None = None
    last = len(bars) - 1
    total = len(bars) - start
    for index in range(start, len(bars)):
        bar = bars[index]
        if pending is not None:
            if pending.reason is PairReason.STOP:
                is_armed = False
            pending = _execute(pending, bar, book, model, costs)
            position = _position_of(book)
        z_score = model.z_score(float(bar.close_a), float(bar.close_b))
        if abs(z_score) <= rules.exit_z:
            is_armed = True
        if index < last and pending is None:
            pending = _decide(position, z_score, rules, is_armed)
        equity.append(
            PairPoint(
                bar.day,
                book.value(bar.close_a, bar.close_b),
                book.cash,
                book.quantity_a,
                book.quantity_b,
                z_score,
            )
        )
        if on_day is not None:
            on_day(index - start + 1, total)
    return PairRun(tuple(equity), tuple(book.trades))


def run_reference(
    bars: Sequence[PairBar], start: int, capital: Decimal, costs: PairCosts
) -> PairRun:
    """Référence (CLAUDE.md §10) : la moitié du capital sur chaque instrument, achetée à
    l'ouverture qui suit la première décision, puis gardée jusqu'au bout."""
    book = _Book(cash=capital)
    equity: list[PairPoint] = []
    for index in range(start, len(bars)):
        bar = bars[index]
        if index == start + 1:
            budget = (capital * LEG_SHARE).quantize(AMOUNT_QUANTUM)
            _buy_within(budget, Leg.A, bar, book, costs.a)
            _buy_within(budget, Leg.B, bar, book, costs.b)
        equity.append(
            PairPoint(
                bar.day,
                book.value(bar.close_a, bar.close_b),
                book.cash,
                book.quantity_a,
                book.quantity_b,
                0.0,
            )
        )
    return PairRun(tuple(equity), tuple(book.trades))


def _decide(
    position: SpreadPosition, z_score: float, rules: PairRules, is_armed: bool
) -> _Order | None:
    if position is SpreadPosition.FLAT:
        if not is_armed:
            return None
        if z_score >= rules.entry_z:
            return _Order(SpreadPosition.SHORT, PairReason.ENTRY)
        if z_score <= -rules.entry_z:
            return _Order(SpreadPosition.LONG, PairReason.ENTRY)
        return None
    # Position longue sur l'écart : on attend qu'il remonte vers 0 ; courte : qu'il redescende
    distance = -z_score if position is SpreadPosition.LONG else z_score
    if distance >= rules.stop_z:
        return _Order(SpreadPosition.FLAT, PairReason.STOP)
    if distance <= rules.exit_z:
        return _Order(SpreadPosition.FLAT, PairReason.EXIT)
    return None


def _position_of(book: _Book) -> SpreadPosition:
    if book.quantity_a > 0:
        return SpreadPosition.LONG
    if book.quantity_a < 0:
        return SpreadPosition.SHORT
    return SpreadPosition.FLAT


def _execute(
    order: _Order, bar: PairBar, book: _Book, model: PairModel, costs: PairCosts
) -> _Order | None:
    """Exécute l'ordre à l'ouverture ; rend ce qui reste à fermer (volume du jour), sinon rien."""
    if order.target is SpreadPosition.FLAT:
        _trade_leg(Leg.A, -book.quantity_a, order.reason, bar, book, costs.a)
        _trade_leg(Leg.B, -book.quantity_b, order.reason, bar, book, costs.b)
        return None if book.is_flat else order
    quantity_a = whole_lots(book.cash * LEG_SHARE / bar.open_a, costs.a.lot_size)
    quantity_b = whole_lots(
        Decimal(str(model.beta)) * quantity_a * bar.open_a / bar.open_b, costs.b.lot_size
    )
    if quantity_a <= 0 or quantity_b <= 0:
        return None
    sign = 1 if order.target is SpreadPosition.LONG else -1
    _trade_leg(Leg.A, sign * quantity_a, order.reason, bar, book, costs.a)
    _trade_leg(Leg.B, -sign * quantity_b, order.reason, bar, book, costs.b)
    return None


def _trade_leg(
    leg: Leg,
    signed_quantity: Decimal,
    reason: PairReason,
    bar: PairBar,
    book: _Book,
    costs: InstrumentCosts,
) -> None:
    """Achète (quantité positive) ou vend (négative) au marché à l'ouverture."""
    if signed_quantity == 0:
        return
    side = OrderSide.BUY if signed_quantity > 0 else OrderSide.SELL
    price = bar.open_a if leg is Leg.A else bar.open_b
    fill = market_fill(side, abs(signed_quantity), market_at(price, costs), costs.parameters)
    _book_fill(leg, side, reason, bar.day, fill, book)


def _buy_within(
    budget: Decimal, leg: Leg, bar: PairBar, book: _Book, costs: InstrumentCosts
) -> None:
    """Achète tout ce que le budget permet, frais compris ; si l'impact rend l'achat trop cher,
    la quantité baisse en proportion du dépassement (même règle que `backtest/engine.py`)."""
    price = bar.open_a if leg is Leg.A else bar.open_b
    parameters = costs.parameters
    ask = price * (1 + parameters.spread_bps / BASIS_POINTS_PER_UNIT * HALF)
    unit_cost = ask * (1 + parameters.commission_bps / BASIS_POINTS_PER_UNIT)
    quantity = whole_lots(budget / unit_cost, costs.lot_size)
    market = market_at(price, costs)
    for _ in range(MAX_SIZING_ATTEMPTS):
        if quantity <= 0:
            return
        fill = market_fill(OrderSide.BUY, quantity, market, parameters)
        cost = fill.notional + fill.commission
        if cost <= budget:
            _book_fill(leg, OrderSide.BUY, PairReason.HOLD, bar.day, fill, book)
            return
        smaller = whole_lots(quantity * budget / cost, costs.lot_size)
        quantity = smaller if smaller < quantity else quantity - costs.lot_size


def _book_fill(
    leg: Leg, side: OrderSide, reason: PairReason, day: date, fill: Fill, book: _Book
) -> None:
    signed = fill.quantity if side is OrderSide.BUY else -fill.quantity
    cash_change = -(fill.notional + fill.commission)
    if side is OrderSide.SELL:
        cash_change = fill.notional - fill.commission
    book.cash = (book.cash + cash_change).quantize(AMOUNT_QUANTUM)
    if leg is Leg.A:
        book.quantity_a += signed
    else:
        book.quantity_b += signed
    book.trades.append(
        PairTrade(
            day=day,
            leg=leg,
            side=side,
            reason=reason,
            quantity=fill.quantity,
            price=fill.price,
            notional=fill.notional,
            commission=fill.commission,
            spread_cost=fill.spread_cost,
            impact_cost=fill.impact_cost,
        )
    )
