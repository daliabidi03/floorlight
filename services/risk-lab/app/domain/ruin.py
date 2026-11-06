"""La charge de sinistres et la ruine (ACT-00, ADR-038 D8, F-ACT-13 à 15)."""

import math
from dataclasses import dataclass
from statistics import NormalDist

import numpy as np

from app.domain.pricing import FloatArray

CONFIDENCE_Z = 1.96
TAIL_QUANTILE = 99.5
HISTOGRAM_BINS = 12
NORMAL = NormalDist()


@dataclass(frozen=True)
class RuinAssumptions:
    contracts: int
    # Par contrat et par an
    frequency: float
    mean_cost: float
    cost_variation: float
    deductible: float
    limit: float | None
    # Par contrat et par an, frais compris
    premium: float
    expense_loading: float
    capital: float
    years: int
    simulations: int


@dataclass(frozen=True)
class HistogramBar:
    low: float
    high: float
    share: float


@dataclass(frozen=True)
class SurplusYear:
    year: int
    low: float
    median: float
    high: float


@dataclass(frozen=True)
class RuinResult:
    ruin_probability: float
    ruin_low: float
    ruin_high: float
    mean_claims: float
    expected_claims: float
    claims_deviation: float
    claims_tail: float
    net_premium: float
    histogram: list[HistogramBar]
    surplus: list[SurplusYear]


def lognormal_parameters(mean: float, variation: float) -> tuple[float, float]:
    """F-ACT-13 : la moyenne et le coefficient de variation donnent mu et sigma."""
    sigma_squared = math.log(1 + variation**2)
    return math.log(mean) - sigma_squared / 2, math.sqrt(sigma_squared)


def _limited_mean(limit: float, mu: float, sigma: float) -> float:
    """E[min(X, u)] pour une loi lognormale."""
    if limit <= 0:
        return 0.0
    logarithm = math.log(limit)
    mean = math.exp(mu + sigma**2 / 2)
    return mean * NORMAL.cdf((logarithm - mu - sigma**2) / sigma) + limit * (
        1 - NORMAL.cdf((logarithm - mu) / sigma)
    )


def expected_paid_cost(
    mean: float, variation: float, deductible: float, limit: float | None
) -> float:
    """F-ACT-13 : ce qu'un sinistre coûte en moyenne, après franchise et plafond."""
    mu, sigma = lognormal_parameters(mean, variation)
    top = mean if limit is None else _limited_mean(limit, mu, sigma)
    return top - _limited_mean(deductible, mu, sigma)


def paid_costs(costs: FloatArray, deductible: float, limit: float | None) -> FloatArray:
    capped = costs if limit is None else np.minimum(costs, limit)
    paid: FloatArray = np.maximum(capped - deductible, 0.0)
    return paid


def simulate_claims(assumptions: RuinAssumptions, seed: int) -> FloatArray:
    """F-ACT-14 : une ligne par simulation, une colonne par année : la charge totale."""
    random = np.random.default_rng(seed)
    mu, sigma = lognormal_parameters(assumptions.mean_cost, assumptions.cost_variation)
    rate = assumptions.contracts * assumptions.frequency
    totals = np.zeros((assumptions.simulations, assumptions.years))
    for year in range(assumptions.years):
        counts = random.poisson(rate, assumptions.simulations)
        costs = random.lognormal(mu, sigma, int(counts.sum()))
        owners = np.repeat(np.arange(assumptions.simulations), counts)
        totals[:, year] = np.bincount(
            owners,
            weights=paid_costs(costs, assumptions.deductible, assumptions.limit),
            minlength=assumptions.simulations,
        )
    return totals


def wilson_interval(successes: int, trials: int) -> tuple[float, float]:
    """F-ACT-15 : un intervalle à 95 % qui reste juste quand la probabilité est très petite."""
    share = successes / trials
    z_squared = CONFIDENCE_Z**2
    centre = (share + z_squared / (2 * trials)) / (1 + z_squared / trials)
    margin = (
        CONFIDENCE_Z
        * math.sqrt(share * (1 - share) / trials + z_squared / (4 * trials**2))
        / (1 + z_squared / trials)
    )
    return max(centre - margin, 0.0), min(centre + margin, 1.0)


def _histogram(values: FloatArray) -> list[HistogramBar]:
    """Les années rares au-delà de 99,5 % rejoignent la dernière barre : elles écraseraient tout."""
    tail = float(np.percentile(values, TAIL_QUANTILE))
    shares, edges = np.histogram(np.minimum(values, tail), bins=HISTOGRAM_BINS)
    return [
        HistogramBar(float(edges[index]), float(edges[index + 1]), float(share / len(values)))
        for index, share in enumerate(shares)
    ]


def ruin_result(assumptions: RuinAssumptions, claims: FloatArray) -> RuinResult:
    """F-ACT-15 : le capital, plus les primes nettes de frais, moins les sinistres, année après
    année. La ruine survient dès qu'une fin d'année passe à zéro ou en dessous.
    """
    net_premium = assumptions.contracts * assumptions.premium * (1 - assumptions.expense_loading)
    collected = net_premium * np.arange(1, assumptions.years + 1)
    surplus = assumptions.capital + collected - np.cumsum(claims, axis=1)
    ruined = int((surplus <= 0).any(axis=1).sum())
    low, high = wilson_interval(ruined, assumptions.simulations)
    yearly = claims.ravel()
    paid_cost = expected_paid_cost(
        assumptions.mean_cost,
        assumptions.cost_variation,
        assumptions.deductible,
        assumptions.limit,
    )
    quantiles = np.percentile(surplus, [5, 50, 95], axis=0)
    return RuinResult(
        ruin_probability=ruined / assumptions.simulations,
        ruin_low=low,
        ruin_high=high,
        mean_claims=float(yearly.mean()),
        expected_claims=assumptions.contracts * assumptions.frequency * paid_cost,
        claims_deviation=float(yearly.std()),
        claims_tail=float(np.percentile(yearly, TAIL_QUANTILE)),
        net_premium=net_premium,
        histogram=_histogram(yearly),
        surplus=[
            SurplusYear(
                year + 1,
                float(quantiles[0, year]),
                float(quantiles[1, year]),
                float(quantiles[2, year]),
            )
            for year in range(assumptions.years)
        ],
    )
