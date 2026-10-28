"""Historique du portefeuille tel qu'il est aujourd'hui (RSK-02 ; docs/formules.md F-RSK-01).

Simulation historique : chaque position garde sa quantité d'aujourd'hui ; son cours de chaque
journée est converti dans la devise du portefeuille au taux de la même journée, puis ramené à sa
valeur d'aujourd'hui. On ne garde que les journées où tous les instruments détenus, et les taux de
change utiles, ont coté (un jour férié d'une place est écarté).
"""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from datetime import date

import numpy as np
from numpy.typing import NDArray

# Devise par laquelle on croise deux devises sans paire directe (comme core-api, F-TRD-01)
CROSS_CURRENCY = "USD"

Closes = Mapping[date, float]
FloatArray = NDArray[np.float64]


class MissingExchangeRateError(ValueError):
    """Aucune paire, directe, inverse ou croisée par le dollar, pour convertir une devise."""


def exchange_rate_history(
    from_currency: str, to_currency: str, pairs: Mapping[tuple[str, str], Closes]
) -> Closes | None:
    """Taux de chaque journée : 1 unité de `from_currency` = x `to_currency`.

    `pairs` : clôtures de chaque paire, rangées par (devise de base, devise de cotation). None :
    même devise, taux 1. Paire directe, inverse, sinon croisée par le dollar.
    """
    if from_currency == to_currency:
        return None
    direct = _pair_rates(from_currency, to_currency, pairs)
    if direct is not None:
        return direct
    first_leg = _pair_rates(from_currency, CROSS_CURRENCY, pairs)
    second_leg = _pair_rates(CROSS_CURRENCY, to_currency, pairs)
    if first_leg is None or second_leg is None:
        raise MissingExchangeRateError(
            f"aucun taux pour convertir {from_currency} en {to_currency}"
        )
    return {day: first_leg[day] * second_leg[day] for day in first_leg.keys() & second_leg.keys()}


def _pair_rates(
    from_currency: str, to_currency: str, pairs: Mapping[tuple[str, str], Closes]
) -> Closes | None:
    if from_currency == to_currency:
        return None
    direct = pairs.get((from_currency, to_currency))
    if direct is not None:
        return direct
    inverse = pairs.get((to_currency, from_currency))
    if inverse is not None:
        return {day: 1 / rate for day, rate in inverse.items() if rate > 0}
    return None


def in_reference_currency(closes: Closes, rates: Closes | None) -> Closes:
    """Cours converti chaque journée où le cours et le taux sont connus."""
    if rates is None:
        return closes
    return {day: close * rates[day] for day, close in closes.items() if day in rates}


def common_days(series: Iterable[Closes]) -> list[date]:
    """Journées présentes dans toutes les séries, de la plus ancienne à la plus récente."""
    days: set[date] | None = None
    for closes in series:
        days = set(closes) if days is None else days & closes.keys()
    return sorted(days or set())


@dataclass(frozen=True, slots=True)
class AlignedHistory:
    """Cours alignés : une ligne par journée commune, une colonne par série."""

    days: list[date]
    prices: FloatArray


def align(series: Sequence[Closes], window_returns: int) -> AlignedHistory:
    """Les `window_returns` + 1 dernières journées communes (de quoi faire `window_returns`
    rendements), ou toutes s'il y en a moins."""
    days = common_days(series)[-(window_returns + 1) :]
    prices = np.array([[closes[day] for closes in series] for day in days], dtype=np.float64)
    return AlignedHistory(days, prices.reshape(len(days), len(series)))


def holding_values(prices: FloatArray, values_now: FloatArray) -> FloatArray:
    """Valeur de chaque position chaque journée, à quantité constante : cours / dernier cours x
    valeur d'aujourd'hui (la dernière ligne redonne exactement les valeurs d'aujourd'hui)."""
    result: FloatArray = prices / prices[-1] * values_now
    return result
