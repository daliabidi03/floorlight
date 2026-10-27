"""Historique journalier synthétique (ANA-03 : « réel si disponible, sinon simulé et étiqueté »).

Utilisé tant qu'aucun historique réel n'a été importé (`task data:import`). Toujours affiché
« Synthétique » (règle d'or 6).

Le chemin est construit **à rebours** depuis le prix de référence : il se raccorde exactement au
prix de départ de la simulation, sans saut le jour où le mode Simulé prend le relais.
- actions, devises, matières premières : rendements journaliers d'un GBM à la volatilité de
  l'instrument (P(t-1) = P(t) · e^(-r(t))) ;
- obligations : facteurs de la courbe remontés par le même processus de Vasicek (un processus
  d'Ornstein-Uhlenbeck stationnaire se lit de la même façon dans les deux sens du temps), puis
  prix de l'émission sur la courbe de chaque jour.
"""

import math
from collections.abc import Callable
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal

import numpy as np

from app.domain.candles import Candle
from app.domain.quote import round_to_tick
from app.domain.trading_session import TRADING_DAYS_PER_YEAR

SATURDAY = 5
# Écart d'ouverture et amplitude dans la journée, en part de la volatilité journalière.
OPENING_GAP_SHARE = 0.3
INTRADAY_RANGE_SHARE = 0.5
VOLUME_DISPERSION = 0.4


def business_days_before(end: date, count: int) -> list[date]:
    """Les `count` jours ouvrés (lundi à vendredi) avant `end`, du plus ancien au plus récent."""
    days: list[date] = []
    day = end - timedelta(days=1)
    while len(days) < count:
        if day.weekday() < SATURDAY:
            days.append(day)
        day -= timedelta(days=1)
    return sorted(days)


def daily_closes_backward(
    last_close: float, drift: float, volatility: float, days: int, random: np.random.Generator
) -> list[float]:
    """Clôtures d'un GBM remonté depuis `last_close` : la dernière vaut exactement `last_close`."""
    dt = 1 / TRADING_DAYS_PER_YEAR
    returns = random.normal((drift - volatility**2 / 2) * dt, volatility * math.sqrt(dt), days - 1)
    closes = [last_close]
    for daily_return in reversed(returns):
        closes.append(closes[-1] * math.exp(-float(daily_return)))
    return list(reversed(closes))


def candles_from_closes(
    days: list[date],
    closes: list[float],
    volatility: float,
    average_daily_volume: float,
    tick_size: Decimal,
    random: np.random.Generator,
) -> list[Candle]:
    """Bougies D1 autour des clôtures : écart d'ouverture et amplitude suivant la volatilité."""
    daily_volatility = volatility / math.sqrt(TRADING_DAYS_PER_YEAR)
    candles = []
    previous_close = closes[0]
    for day, close in zip(days, closes, strict=True):
        open_price = previous_close * math.exp(
            float(random.normal(0, OPENING_GAP_SHARE * daily_volatility))
        )
        stretch = abs(float(random.normal(0, INTRADAY_RANGE_SHARE * daily_volatility)))
        high = max(open_price, close) * math.exp(stretch)
        low = min(open_price, close) * math.exp(-stretch)
        volume = (
            round(average_daily_volume * math.exp(float(random.normal(0, VOLUME_DISPERSION))))
            if average_daily_volume > 0
            else 0
        )
        candles.append(
            Candle(
                open_time=datetime.combine(day, time(0), tzinfo=UTC),
                open=round_to_tick(open_price, tick_size),
                high=round_to_tick(high, tick_size),
                low=round_to_tick(low, tick_size),
                close=round_to_tick(close, tick_size),
                volume=volume,
            )
        )
        previous_close = close
    return candles


def factor_paths_backward(
    today_factors: tuple[float, float, float],
    long_term_factors: tuple[float, float, float],
    mean_reversion: float,
    volatilities: tuple[float, float, float],
    days: int,
    random: np.random.Generator,
) -> list[tuple[float, float, float]]:
    """Facteurs (niveau, pente, courbure) remontés jour par jour ; le dernier est celui du jour."""
    dt = 1 / TRADING_DAYS_PER_YEAR
    decay = math.exp(-mean_reversion * dt)
    spreads = [
        volatility * math.sqrt((1 - decay**2) / (2 * mean_reversion)) for volatility in volatilities
    ]

    def step(value: float, factor: int) -> float:
        long_term = long_term_factors[factor]
        shock = float(random.standard_normal())
        return long_term + (value - long_term) * decay + spreads[factor] * shock

    path = [today_factors]
    for _ in range(days - 1):
        level, slope, curvature = path[-1]
        path.append((step(level, 0), step(slope, 1), step(curvature, 2)))
    return list(reversed(path))


def bond_candles(
    days: list[date],
    factors: list[tuple[float, float, float]],
    price_on: Callable[[date, tuple[float, float, float]], float],
    tick_size: Decimal,
) -> list[Candle]:
    """Une bougie par jour : le prix de l'émission sur la courbe du jour (ouverture = veille)."""
    candles = []
    previous = round_to_tick(price_on(days[0], factors[0]), tick_size)
    for day, day_factors in zip(days, factors, strict=True):
        close = round_to_tick(price_on(day, day_factors), tick_size)
        candles.append(
            Candle(
                open_time=datetime.combine(day, time(0), tzinfo=UTC),
                open=previous,
                high=max(previous, close),
                low=min(previous, close),
                close=close,
                volume=0,
            )
        )
        previous = close
    return candles
