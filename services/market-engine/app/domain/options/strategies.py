"""Stratégies d'options (FOR-04) : leurs jambes, leur gain ou leur perte, leurs seuils de
rentabilité.

Fiche : docs/formules.md, F-OPT-04.

Montants par action (une option porte sur une action) : le service les multiplie par la quantité.
Le coût d'une stratégie est ce qu'elle coûte à mettre en place : positif, on paie (débit) ;
négatif, on encaisse (crédit). Gain ou perte = valeur de la position - coût.
"""

import itertools
import math
from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum

from app.domain.options.black_scholes import (
    NO_GREEKS,
    Greeks,
    MarketInputs,
    OptionKind,
    option_greeks,
    option_price,
    payoff_at_expiry,
)

# Prix d'exercice en part du cours (moneyness) : de 50 % à 150 %
MIN_MONEYNESS = 0.5
MAX_MONEYNESS = 1.5
# Courbes : points de la grille des cours, et largeur d'au moins 25 % de part et d'autre du cours
CURVE_POINTS = 121
MIN_CURVE_HALF_WIDTH = 0.25
CURVE_STANDARD_DEVIATIONS = 3
STRIKE_MARGIN = 0.1
# Deux seuils plus proches que ceci sont le même
SAME_PRICE_TOLERANCE = 1e-9


class LegKind(StrEnum):
    CALL = "CALL"
    PUT = "PUT"
    SHARES = "SHARES"


class Side(StrEnum):
    LONG = "LONG"
    SHORT = "SHORT"

    @property
    def sign(self) -> int:
        return 1 if self is Side.LONG else -1


@dataclass(frozen=True, slots=True)
class Leg:
    """Une jambe : une option achetée ou vendue (avec son prix d'exercice), ou l'action."""

    kind: LegKind
    side: Side
    strike: float | None = None

    def __post_init__(self) -> None:
        if (self.kind is LegKind.SHARES) != (self.strike is None):
            raise ValueError("une option a un prix d'exercice, l'action n'en a pas")

    @property
    def option_kind(self) -> OptionKind | None:
        return {LegKind.CALL: OptionKind.CALL, LegKind.PUT: OptionKind.PUT}.get(self.kind)


class StrategyKind(StrEnum):
    LONG_CALL = "LONG_CALL"
    LONG_PUT = "LONG_PUT"
    COVERED_CALL = "COVERED_CALL"
    PROTECTIVE_PUT = "PROTECTIVE_PUT"
    STRADDLE = "STRADDLE"
    BULL_CALL_SPREAD = "BULL_CALL_SPREAD"
    BEAR_PUT_SPREAD = "BEAR_PUT_SPREAD"


@dataclass(frozen=True, slots=True)
class StrategyShape:
    """Une stratégie du laboratoire : son nom, ce qu'elle vise, ses prix d'exercice par défaut
    (en part du cours, du plus bas au plus haut)."""

    kind: StrategyKind
    name: str
    summary: str
    default_moneyness: tuple[float, ...]

    @property
    def strike_count(self) -> int:
        return len(self.default_moneyness)


SHAPES: tuple[StrategyShape, ...] = (
    StrategyShape(
        StrategyKind.LONG_CALL,
        "Achat d'un call",
        "Parier sur la hausse en ne risquant que la prime payée.",
        (1.0,),
    ),
    StrategyShape(
        StrategyKind.LONG_PUT,
        "Achat d'un put",
        "Parier sur la baisse en ne risquant que la prime payée.",
        (1.0,),
    ),
    StrategyShape(
        StrategyKind.COVERED_CALL,
        "Call couvert",
        "Détenir l'action et vendre un call au-dessus du cours : la prime encaissée amortit une "
        "baisse, mais la hausse est plafonnée au prix d'exercice.",
        (1.05,),
    ),
    StrategyShape(
        StrategyKind.PROTECTIVE_PUT,
        "Put de protection",
        "Détenir l'action et acheter un put sous le cours : une assurance contre la baisse, "
        "payée par la prime.",
        (0.95,),
    ),
    StrategyShape(
        StrategyKind.STRADDLE,
        "Straddle",
        "Acheter un call et un put au même prix d'exercice : gagner sur un grand mouvement, "
        "dans un sens ou dans l'autre.",
        (1.0,),
    ),
    StrategyShape(
        StrategyKind.BULL_CALL_SPREAD,
        "Spread haussier (calls)",
        "Acheter un call et en vendre un plus haut : une hausse moins chère, au gain plafonné.",
        (1.0, 1.1),
    ),
    StrategyShape(
        StrategyKind.BEAR_PUT_SPREAD,
        "Spread baissier (puts)",
        "Acheter un put et en vendre un plus bas : une baisse moins chère, au gain plafonné.",
        (0.9, 1.0),
    ),
)
SHAPE_OF = {shape.kind: shape for shape in SHAPES}


def build_legs(kind: StrategyKind, strikes: Sequence[float]) -> tuple[Leg, ...]:
    """Les jambes de la stratégie, pour ses prix d'exercice du plus bas au plus haut."""
    shape = SHAPE_OF[kind]
    if len(strikes) != shape.strike_count:
        raise ValueError(f"{shape.name} : {shape.strike_count} prix d'exercice attendus")
    if any(strike <= 0 for strike in strikes):
        raise ValueError("Un prix d'exercice est strictement positif")
    if shape.strike_count == 2 and strikes[0] >= strikes[1]:
        raise ValueError(f"{shape.name} : le premier prix d'exercice est sous le second")
    low, high = strikes[0], strikes[-1]
    legs_of_kind = {
        StrategyKind.LONG_CALL: (Leg(LegKind.CALL, Side.LONG, low),),
        StrategyKind.LONG_PUT: (Leg(LegKind.PUT, Side.LONG, low),),
        StrategyKind.COVERED_CALL: (
            Leg(LegKind.SHARES, Side.LONG),
            Leg(LegKind.CALL, Side.SHORT, low),
        ),
        StrategyKind.PROTECTIVE_PUT: (
            Leg(LegKind.SHARES, Side.LONG),
            Leg(LegKind.PUT, Side.LONG, low),
        ),
        StrategyKind.STRADDLE: (
            Leg(LegKind.CALL, Side.LONG, low),
            Leg(LegKind.PUT, Side.LONG, low),
        ),
        StrategyKind.BULL_CALL_SPREAD: (
            Leg(LegKind.CALL, Side.LONG, low),
            Leg(LegKind.CALL, Side.SHORT, high),
        ),
        StrategyKind.BEAR_PUT_SPREAD: (
            Leg(LegKind.PUT, Side.LONG, high),
            Leg(LegKind.PUT, Side.SHORT, low),
        ),
    }
    return legs_of_kind[kind]


@dataclass(frozen=True, slots=True)
class PricedLeg:
    """Une jambe au prix du jour : prime de Black-Scholes d'une option, cours pour l'action."""

    leg: Leg
    price: float
    greeks: Greeks


def leg_value(leg: Leg, market: MarketInputs) -> float:
    """Valeur d'une jambe (achetée) pour ce marché : prix de Black-Scholes, ou le cours."""
    option_kind = leg.option_kind
    if option_kind is None or leg.strike is None:
        return market.spot
    return option_price(option_kind, leg.strike, market)


def price_legs(legs: Sequence[Leg], market: MarketInputs) -> tuple[PricedLeg, ...]:
    priced: list[PricedLeg] = []
    for leg in legs:
        option_kind = leg.option_kind
        if option_kind is None or leg.strike is None:
            priced.append(PricedLeg(leg, market.spot, Greeks(1.0, 0.0, 0.0, 0.0, 0.0)))
        else:
            priced.append(
                PricedLeg(
                    leg,
                    option_price(option_kind, leg.strike, market),
                    option_greeks(option_kind, leg.strike, market),
                )
            )
    return tuple(priced)


def setup_cost(priced: Sequence[PricedLeg]) -> float:
    """Coût de mise en place : primes et action achetées, moins primes encaissées."""
    return sum(item.leg.side.sign * item.price for item in priced)


def position_greeks(priced: Sequence[PricedLeg]) -> Greeks:
    """Sensibilités de la position : somme de celles des jambes, signées (une vente les inverse)."""
    total = NO_GREEKS
    for item in priced:
        total = total.plus(item.greeks.scaled(item.leg.side.sign))
    return total


def pnl_at_expiry(legs: Sequence[Leg], cost: float, spot: float) -> float:
    """Gain ou perte à l'échéance si le sous-jacent cote `spot` ce jour-là."""
    value = 0.0
    for leg in legs:
        option_kind = leg.option_kind
        if option_kind is None or leg.strike is None:
            leg_payoff = spot
        else:
            leg_payoff = payoff_at_expiry(option_kind, leg.strike, spot)
        value += leg.side.sign * leg_payoff
    return value - cost


def pnl_today(legs: Sequence[Leg], cost: float, market: MarketInputs) -> float:
    """Gain ou perte si le cours passait tout de suite à `market.spot` (même durée restante, même
    volatilité, même taux) : nul au cours du jour."""
    return sum(leg.side.sign * leg_value(leg, market) for leg in legs) - cost


def _strikes(legs: Sequence[Leg]) -> list[float]:
    return sorted({leg.strike for leg in legs if leg.strike is not None})


def _final_slope(legs: Sequence[Leg]) -> int:
    """Pente du gain au-delà du plus haut prix d'exercice : +1 par call ou action achetés, -1 par
    vendus ; les puts n'y valent plus rien."""
    return sum(leg.side.sign for leg in legs if leg.kind is not LegKind.PUT)


def breakevens(legs: Sequence[Leg], cost: float) -> tuple[float, ...]:
    """Cours à l'échéance où le gain est nul. Le gain est une droite entre deux prix d'exercice :
    chaque racine se calcule exactement, segment par segment (cours positifs seulement)."""
    kinks = [0.0, *_strikes(legs)]
    roots: list[float] = []

    def add(root: float) -> None:
        if not roots or abs(root - roots[-1]) > SAME_PRICE_TOLERANCE:
            roots.append(root)

    for start, end in itertools.pairwise(kinks):
        at_start = pnl_at_expiry(legs, cost, start)
        at_end = pnl_at_expiry(legs, cost, end)
        if at_start == 0:
            add(start)
        if at_start * at_end < 0:
            add(start + (end - start) * at_start / (at_start - at_end))
    last = kinks[-1]
    at_last = pnl_at_expiry(legs, cost, last)
    if at_last == 0:
        add(last)
    slope = _final_slope(legs)
    if slope != 0 and -at_last / slope > 0:
        add(last - at_last / slope)
    return tuple(roots)


@dataclass(frozen=True, slots=True)
class Extremes:
    """Gain maximal et perte maximale à l'échéance, par action ; None : sans limite."""

    max_gain: float | None
    max_loss: float | None


def extremes(legs: Sequence[Leg], cost: float) -> Extremes:
    """Le gain est une droite entre deux prix d'exercice : ses extrêmes sont à un cours nul, à un
    prix d'exercice, ou sans limite si la pente finale n'est pas nulle."""
    values = [pnl_at_expiry(legs, cost, spot) for spot in (0.0, *_strikes(legs))]
    slope = _final_slope(legs)
    highest = max(values)
    lowest = min(values)
    return Extremes(
        max_gain=None if slope > 0 else max(highest, 0.0),
        max_loss=None if slope < 0 else max(-lowest, 0.0),
    )


def curve_prices(spot: float, legs: Sequence[Leg], market: MarketInputs) -> tuple[float, ...]:
    """Grille régulière des cours du graphique : ±3 écarts-types d'ici l'échéance (au moins ±25 %),
    élargie pour montrer chaque prix d'exercice avec une marge de 10 %."""
    half_width = max(
        CURVE_STANDARD_DEVIATIONS * market.volatility * math.sqrt(market.years),
        MIN_CURVE_HALF_WIDTH,
    )
    strikes = _strikes(legs)
    lowest = spot * max(1 - half_width, 0.01)
    highest = spot * (1 + half_width)
    if strikes:
        lowest = min(lowest, strikes[0] * (1 - STRIKE_MARGIN))
        highest = max(highest, strikes[-1] * (1 + STRIKE_MARGIN))
    step = (highest - lowest) / (CURVE_POINTS - 1)
    return tuple(lowest + step * index for index in range(CURVE_POINTS))
