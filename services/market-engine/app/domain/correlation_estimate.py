"""Corrélations estimées sur l'historique réel (F-MKT-13, ADR-007 D9).

Remplacent les corrélations par défaut (`correlation_defaults.py`) dès qu'un historique réel est
importé. Pour chaque facteur de risque du mode Simulé :
- action, devise, matière première : rendement logarithmique journalier, ln(P(t) / P(t-1)) ;
- facteur de courbe (niveau, pente, courbure) : variation journalière, x(t) - x(t-1).

On garde les journées communes à tous les facteurs (un jour férié d'une place est écarté), puis
les `window` dernières, et l'on calcule la corrélation de Pearson de chaque paire.
"""

import itertools
import math
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date

import numpy as np
from numpy.typing import NDArray

from app.domain.correlation_defaults import shrink_until_positive_definite

# Deux ans de séances : assez d'observations, et des corrélations encore d'actualité.
CORRELATION_WINDOW_DAYS = 2 * 252
MIN_OBSERVATIONS = 60


@dataclass(frozen=True, slots=True)
class CorrelationEstimate:
    drivers: list[str]
    matrix: NDArray[np.float64]
    first_day: date
    last_day: date
    observations: int


def log_returns(closes: Mapping[date, float]) -> dict[date, float]:
    """Rendement logarithmique de chaque journée par rapport à la précédente disponible.

    Une clôture nulle ou négative (ex. pétrole le 20/04/2020) n'a pas de logarithme : les deux
    rendements qui l'entourent sont écartés.
    """
    days = sorted(closes)
    returns = {}
    for previous, day in itertools.pairwise(days):
        if closes[previous] > 0 and closes[day] > 0:
            returns[day] = math.log(closes[day] / closes[previous])
    return returns


def daily_changes(values: Mapping[date, float]) -> dict[date, float]:
    """Variation de chaque journée par rapport à la précédente disponible."""
    days = sorted(values)
    return {day: values[day] - values[previous] for previous, day in itertools.pairwise(days)}


def estimate_correlation(
    series: Mapping[str, Mapping[date, float]], window: int = CORRELATION_WINDOW_DAYS
) -> CorrelationEstimate:
    """Corrélations de Pearson des séries (rendements ou variations), sur leurs jours communs.

    Lève ValueError s'il y a moins de `MIN_OBSERVATIONS` jours communs, ou si une série ne varie
    pas (sa corrélation n'est pas définie).
    """
    drivers = list(series)
    common = sorted(set.intersection(*(set(values) for values in series.values())))[-window:]
    if len(common) < MIN_OBSERVATIONS:
        raise ValueError(
            f"{len(common)} jours communs : il en faut au moins {MIN_OBSERVATIONS} pour estimer"
        )
    observations = np.array([[series[driver][day] for driver in drivers] for day in common])
    if np.any(observations.std(axis=0) == 0):
        raise ValueError("une série ne varie pas : sa corrélation n'est pas définie")
    matrix = np.corrcoef(observations, rowvar=False)
    return CorrelationEstimate(
        drivers=drivers,
        matrix=shrink_until_positive_definite(matrix),
        first_day=common[0],
        last_day=common[-1],
        observations=len(common),
    )


def correlation_for(
    drivers: list[str], estimate: CorrelationEstimate
) -> NDArray[np.float64] | None:
    """Sous-matrice de l'estimation, dans l'ordre de `drivers` ; None s'il en manque un.

    Une sous-matrice principale d'une matrice définie positive l'est aussi : Cholesky réussit.
    """
    index = {driver: position for position, driver in enumerate(estimate.drivers)}
    if any(driver not in index for driver in drivers):
        return None
    positions = [index[driver] for driver in drivers]
    return estimate.matrix[np.ix_(positions, positions)]
