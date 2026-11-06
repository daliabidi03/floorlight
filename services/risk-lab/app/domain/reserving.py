"""Le provisionnement des sinistres (ACT-04, ADR-038 D7, F-ACT-10 à 12).

Un triangle : une ligne par année de survenance, une colonne par âge, des montants cumulés. Les
cases à venir valent `nan`. Tout se calcule ici à la main ; seule l'erreur de Mack vient du paquet
`chainladder`.
"""

from dataclasses import dataclass

import numpy as np
import numpy.typing as npt

FloatArray = npt.NDArray[np.float64]


@dataclass(frozen=True)
class ChainLadder:
    # Rapport entre deux âges consécutifs, puis rapport jusqu'à la fin, par âge
    factors: list[float]
    cumulative_factors: list[float]
    # Par année de survenance
    latest: list[float]
    ultimates: list[float]
    reserves: list[float]

    @property
    def total_reserve(self) -> float:
        return float(sum(self.reserves))


def latest_of(triangle: FloatArray) -> FloatArray:
    """La dernière valeur connue de chaque année de survenance."""
    known = ~np.isnan(triangle)
    last = known.sum(axis=1) - 1
    values: FloatArray = triangle[np.arange(len(triangle)), last]
    return values


def development_factors(triangle: FloatArray) -> FloatArray:
    """F-ACT-10 : chaque rapport pèse selon les montants : les grandes années comptent plus."""
    columns = triangle.shape[1]
    factors = np.ones(columns - 1)
    for age in range(columns - 1):
        known = ~np.isnan(triangle[:, age + 1])
        factors[age] = triangle[known, age + 1].sum() / triangle[known, age].sum()
    return factors


def chain_ladder(triangle: FloatArray) -> ChainLadder:
    """F-ACT-10 : complète le triangle en supposant que le passé se répète."""
    factors = development_factors(triangle)
    to_ultimate = np.append(np.cumprod(factors[::-1])[::-1], 1.0)
    latest = latest_of(triangle)
    ages = (~np.isnan(triangle)).sum(axis=1) - 1
    ultimates = latest * to_ultimate[ages]
    return ChainLadder(
        factors=factors.tolist(),
        cumulative_factors=to_ultimate.tolist(),
        latest=latest.tolist(),
        ultimates=ultimates.tolist(),
        reserves=(ultimates - latest).tolist(),
    )


def bornhuetter_ferguson(triangle: FloatArray, a_priori: float) -> list[float]:
    """F-ACT-12 : la provision d'une année = a priori x part qu'il reste à voir arriver.

    Une année récente, encore peu développée, dépend surtout de l'a priori, et bouge moins qu'avec
    Chain-Ladder quand sa première valeur est anormale.
    """
    ladder = chain_ladder(triangle)
    ages = (~np.isnan(triangle)).sum(axis=1) - 1
    to_ultimate = np.array(ladder.cumulative_factors)[ages]
    return [float(a_priori * (1 - 1 / factor)) for factor in to_ultimate]


def without_last_diagonal(triangle: FloatArray) -> FloatArray:
    """Le triangle tel qu'on le connaissait un an plus tôt."""
    earlier = triangle.copy()
    known = (~np.isnan(triangle)).sum(axis=1) - 1
    earlier[np.arange(len(triangle)), known] = np.nan
    return earlier


def next_diagonal_of_chain_ladder(earlier: FloatArray) -> float:
    """Ce que Chain-Ladder aurait prévu de payer l'année suivante, sur le triangle d'alors."""
    factors = development_factors(earlier[:-1, :-1])
    latest = latest_of(earlier[:-1])
    ages = (~np.isnan(earlier[:-1])).sum(axis=1) - 1
    usable = ages < len(factors)
    return float((latest[usable] * (factors[ages[usable]] - 1)).sum())


def next_diagonal_of_bornhuetter_ferguson(earlier: FloatArray, a_priori: float) -> float:
    """La même prévision : a priori x part du développement attendue l'année suivante."""
    factors = development_factors(earlier[:-1, :-1])
    to_ultimate = np.append(np.cumprod(factors[::-1])[::-1], 1.0)
    ages = (~np.isnan(earlier[:-1])).sum(axis=1) - 1
    usable = ages < len(factors)
    developed = 1 / to_ultimate
    gained = developed[ages[usable] + 1] - developed[ages[usable]]
    return float((a_priori * gained).sum())


def actual_next_diagonal(triangle: FloatArray) -> float:
    """Ce qui s'est vraiment ajouté sur la dernière diagonale.

    Ni la plus ancienne année, dont le dernier rapport n'était pas encore connu, ni la plus
    récente, qui n'existait pas encore : les méthodes ne prévoient que les années entre les deux.
    """
    earlier = without_last_diagonal(triangle)
    rows = np.arange(1, len(triangle) - 1)
    return float((latest_of(triangle[rows]) - latest_of(earlier[rows])).sum())


def synthetic_triangle(seed: int, years: int = 10) -> FloatArray:
    """Un triangle inventé, étiqueté comme tel : un portefeuille qui grandit, un bruit réaliste."""
    random = np.random.default_rng(seed)
    pattern = 1 - np.exp(-0.75 * np.arange(1, years + 1))
    pattern = pattern / pattern[-1]
    triangle = np.full((years, years), np.nan)
    for year in range(years):
        final = 10_000 * 1.04**year * random.lognormal(0.0, 0.08)
        increments = np.diff(pattern, prepend=0.0) * random.lognormal(0.0, 0.05, years)
        path = np.cumsum(increments) / increments.sum() * final
        triangle[year, : years - year] = path[: years - year]
    return np.round(triangle)
