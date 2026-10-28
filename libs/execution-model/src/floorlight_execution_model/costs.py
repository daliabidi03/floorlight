"""Coûts d'une exécution : fourchette, impact de marché, frais (docs/formules.md, F-TRD-04 à 07).

Fonctions pures, en `Decimal` : le même calcul sert au trading manuel, au backtesting et à
l'agent IA (ADR-002 D7).
"""

from decimal import ROUND_CEILING, ROUND_FLOOR, ROUND_HALF_EVEN, Decimal

from floorlight_execution_model.orders import OrderSide
from floorlight_execution_model.parameters import (
    BASIS_POINTS_PER_UNIT,
    MAX_MARKET_IMPACT,
    TRADING_DAYS_PER_YEAR,
)

# Montants calculés à 8 décimales (colonnes NUMERIC(24, 8)) ; arrondis à la devise ensuite
AMOUNT_QUANTUM = Decimal("0.00000001")
TWO = Decimal(2)


def bid_and_ask(price: Decimal, spread_bps: Decimal) -> tuple[Decimal, Decimal]:
    """Prix vendeur (bid) et acheteur (ask) de part et d'autre du dernier prix (F-TRD-04)."""
    half_spread = spread_bps / BASIS_POINTS_PER_UNIT / TWO
    return price * (1 - half_spread), price * (1 + half_spread)


def daily_volatility(annual_volatility: Decimal) -> Decimal:
    """Volatilité d'une journée : volatilité annuelle / √252."""
    return annual_volatility / Decimal(TRADING_DAYS_PER_YEAR).sqrt()


def market_impact(
    quantity: Decimal,
    average_daily_volume: Decimal,
    annual_volatility: Decimal,
    coefficient: Decimal,
) -> Decimal:
    """Glissement relatif dû à la taille de l'ordre, en racine carrée (F-TRD-05) :
    k * sigma_jour * √(quantité / volume quotidien moyen), plafonné à 5 %."""
    participation = quantity / average_daily_volume
    impact = coefficient * daily_volatility(annual_volatility) * participation.sqrt()
    return min(impact, MAX_MARKET_IMPACT)


def round_to_tick_against_trader(price: Decimal, tick_size: Decimal, side: OrderSide) -> Decimal:
    """Au pas de cotation, jamais en faveur du client : vers le haut à l'achat, vers le bas à la
    vente. Un prix ne descend jamais sous un pas."""
    rounding = ROUND_CEILING if side is OrderSide.BUY else ROUND_FLOOR
    ticks = (price / tick_size).to_integral_value(rounding=rounding)
    return max(ticks * tick_size, tick_size)


def commission(notional: Decimal, commission_bps: Decimal) -> Decimal:
    """Frais de courtage proportionnels au montant échangé (F-TRD-06)."""
    fee = notional * commission_bps / BASIS_POINTS_PER_UNIT
    return fee.quantize(AMOUNT_QUANTUM, rounding=ROUND_HALF_EVEN)


def fillable_quantity(
    remaining: Decimal,
    average_daily_volume: Decimal,
    max_participation: Decimal,
    lot_size: Decimal,
) -> Decimal:
    """Quantité exécutable en un passage (F-TRD-07) : au plus une part du volume quotidien
    moyen, en lots entiers, et au moins un lot pour que l'ordre avance toujours."""
    lots = (average_daily_volume * max_participation / lot_size).to_integral_value(
        rounding=ROUND_FLOOR
    )
    available = max(lots, Decimal(1)) * lot_size
    return min(remaining, available)
