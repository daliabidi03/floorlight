"""Deux produits structurés simples, valorisés par Black-Scholes (EXT-145, F-OPT-10 et 11).

Un produit structuré est un emballage : une obligation qui protège (ou rémunère) le capital, plus
une option qui donne la performance (ou la reprend). Le décomposer, c'est le comprendre.

**Capital garanti** (notionnel N, échéance T, cours de départ S0) : l'émetteur achète une
obligation zéro-coupon qui vaudra N à l'échéance, pour N·e^(-rT) aujourd'hui. Le reste du nominal,
moins sa marge, achète des calls à la monnaie. La participation est la part de la hausse rendue :
    participation = (N - N·e^(-rT) - marge) / ((N / S0) · Call(S0, K = S0))
À l'échéance : N + participation · N · max(S_T / S0 - 1, 0).

**Reverse convertible** : l'investisseur prête N et vend un put à la monnaie sur N / S0 actions. Le
coupon est ce que l'émetteur peut payer avec les intérêts et la prime du put, moins sa marge :
    coupon = (N + (N / S0) · Put(S0, K = S0) - marge) · e^(rT) - N
À l'échéance : N + coupon si S_T ≥ S0 ; sinon (N / S0) actions, valant (N / S0)·S_T, + coupon.
"""

import math
from dataclasses import dataclass
from enum import StrEnum

from app.domain.options.black_scholes import MarketInputs, OptionKind, option_price

PAYOFF_MOVES = (-0.40, -0.20, 0.0, 0.20, 0.40)


class StructuredKind(StrEnum):
    CAPITAL_PROTECTED = "CAPITAL_PROTECTED"
    REVERSE_CONVERTIBLE = "REVERSE_CONVERTIBLE"


@dataclass(frozen=True, slots=True)
class PayoffPoint:
    """Ce que rend le produit à l'échéance si le sous-jacent a bougé de `move` (-0,20 = -20 %)."""

    move: float
    product: float
    underlying: float


@dataclass(frozen=True, slots=True)
class StructuredValuation:
    kind: StructuredKind
    notional: float
    # Prix de l'obligation zéro-coupon aujourd'hui, et de l'option (par action), et leur nombre
    bond_price: float
    option_price: float
    options_count: float
    issuer_margin: float
    # Capital garanti : part de la hausse rendue ; reverse convertible : coupon total, en devise
    participation: float | None
    coupon: float | None
    payoff: list[PayoffPoint]


def zero_coupon_price(notional: float, market: MarketInputs) -> float:
    """Ce que coûte aujourd'hui la promesse de rendre `notional` à l'échéance."""
    return notional * math.exp(-market.rate * market.years)


def capital_protected(
    notional: float, market: MarketInputs, issuer_margin: float = 0.0
) -> StructuredValuation:
    """F-OPT-10 : obligation zéro-coupon + calls à la monnaie achetés avec le reste."""
    bond = zero_coupon_price(notional, market)
    call = option_price(OptionKind.CALL, market.spot, market)
    shares = notional / market.spot
    budget = notional - bond - issuer_margin
    participation = max(budget, 0.0) / (shares * call)
    payoff = [
        PayoffPoint(
            move=move,
            product=notional + participation * notional * max(move, 0.0),
            underlying=notional * (1 + move),
        )
        for move in PAYOFF_MOVES
    ]
    return StructuredValuation(
        kind=StructuredKind.CAPITAL_PROTECTED,
        notional=notional,
        bond_price=bond,
        option_price=call,
        options_count=shares * participation,
        issuer_margin=issuer_margin,
        participation=participation,
        coupon=None,
        payoff=payoff,
    )


def reverse_convertible(
    notional: float, market: MarketInputs, issuer_margin: float = 0.0
) -> StructuredValuation:
    """F-OPT-11 : prêt de N + vente d'un put à la monnaie sur N / S0 actions."""
    put = option_price(OptionKind.PUT, market.spot, market)
    shares = notional / market.spot
    coupon = (notional + shares * put - issuer_margin) * math.exp(market.rate * market.years) - (
        notional
    )
    payoff = [
        PayoffPoint(
            move=move,
            product=(notional if move >= 0 else shares * market.spot * (1 + move)) + coupon,
            underlying=notional * (1 + move),
        )
        for move in PAYOFF_MOVES
    ]
    return StructuredValuation(
        kind=StructuredKind.REVERSE_CONVERTIBLE,
        notional=notional,
        bond_price=zero_coupon_price(notional, market),
        option_price=put,
        options_count=shares,
        issuer_margin=issuer_margin,
        participation=None,
        coupon=coupon,
        payoff=payoff,
    )
