"""Données de départ d'un instrument, tirées d'un an de cours journaliers (ADR-016 D2).

- Prix de référence : la dernière clôture connue.
- Volatilité : écart-type des rendements simples journaliers fois √252 (F-RSK-01), sur l'année.
- Volume quotidien moyen : moyenne des 60 dernières séances qui ont un volume (modèle
  d'exécution, impact de marché, F-TRD-05).
- Pas de cotation : celui de la place, affiné pour un prix bas (F-MKT-18).
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from app.domain.risk_metrics import annualized_volatility, simple_returns

AVERAGE_VOLUME_SESSIONS = 60
# Le pas ne dépasse pas 0,05 % du prix : un pas d'un centime sur une action à 0,80 £ ferait
# des sauts de 1,25 % ; affiné, il reste celui de la place pour un prix courant.
MAX_TICK_FRACTION_OF_PRICE = 0.0005
MIN_SESSIONS_FOR_VOLATILITY = 20


@dataclass(frozen=True, slots=True)
class DailyBar:
    """Une séance : date, clôture, volume (None quand la source ne le donne pas)."""

    day: date
    close: float | None
    volume: float | None


@dataclass(frozen=True, slots=True)
class ReferenceStatistics:
    last_close: float
    last_day: date
    volatility: float | None
    average_daily_volume: float
    sessions: int


def reference_statistics(bars: Sequence[DailyBar]) -> ReferenceStatistics | None:
    """Statistiques de départ ; None sans aucune clôture. Volatilité None sous 20 séances."""
    closed = [bar for bar in bars if bar.close is not None and bar.close > 0]
    if not closed:
        return None
    closes = [bar.close for bar in closed if bar.close is not None]
    volatility = (
        annualized_volatility(simple_returns(closes))
        if len(closes) >= MIN_SESSIONS_FOR_VOLATILITY
        else None
    )
    volumes = [bar.volume for bar in closed if bar.volume is not None and bar.volume > 0]
    recent_volumes = volumes[-AVERAGE_VOLUME_SESSIONS:]
    average_volume = sum(recent_volumes) / len(recent_volumes) if recent_volumes else 0.0
    return ReferenceStatistics(
        last_close=closes[-1],
        last_day=closed[-1].day,
        volatility=volatility,
        average_daily_volume=average_volume,
        sessions=len(closes),
    )


def tick_size_for(price: Decimal, market_tick: Decimal) -> Decimal:
    """Pas de cotation : celui de la place, ou une puissance de 10 plus fine si le prix est bas.

    Exemple : place à 0,01, prix 0,80 → 0,80 fois 0,0005 = 0,0004 → 10⁻⁴ ; prix 38 → 0,01.
    """
    if price <= 0:
        raise ValueError("Le prix de référence doit être positif.")
    exponent = math.floor(math.log10(float(price) * MAX_TICK_FRACTION_OF_PRICE))
    fine_tick = Decimal(1).scaleb(exponent)
    return min(market_tick, fine_tick)
