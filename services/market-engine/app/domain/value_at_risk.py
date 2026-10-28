"""Value at Risk et Expected Shortfall, par trois méthodes (RSK-02 ; formules F-RSK-02 à 04).

Convention (CLAUDE.md §9) : une VaR est un nombre positif = une perte. « VaR 95 % à 1 jour » :
la perte d'une journée qui n'est dépassée qu'une fois sur vingt. L'Expected Shortfall (ou CVaR)
est la perte moyenne de ces pires journées.

- historique : les pires rendements réellement observés ;
- paramétrique : loi normale de même moyenne et de même écart-type ;
- Monte Carlo : 10 000 journées tirées d'une loi normale multivariée (moyennes et covariances
  des instruments, décomposition de Cholesky), graine fixe pour un résultat reproductible.
"""

import math
from dataclasses import dataclass
from enum import StrEnum
from statistics import NormalDist

import numpy as np
from numpy.typing import NDArray

DEFAULT_CONFIDENCE = 0.95
HORIZON_DAYS = 1
MONTE_CARLO_SIMULATIONS = 10_000
MONTE_CARLO_SEED = 20_261_028
# n x (1 - 95 %) vaut 5,000000000000004 pour n = 100 : arrondi avant de prendre l'entier supérieur
TAIL_SIZE_DECIMALS = 9

FloatArray = NDArray[np.float64]


class VarMethod(StrEnum):
    HISTORICAL = "HISTORICAL"
    PARAMETRIC = "PARAMETRIC"
    MONTE_CARLO = "MONTE_CARLO"


@dataclass(frozen=True, slots=True)
class LossEstimate:
    """VaR et Expected Shortfall, dans l'unité des données : part de la valeur ou montant."""

    value_at_risk: float
    expected_shortfall: float


def tail_size(observations: int, confidence: float) -> int:
    """Nombre de pires cas qui forment la queue : ⌈n x (1 - niveau de confiance)⌉, au moins 1."""
    return max(1, math.ceil(round(observations * (1 - confidence), TAIL_SIZE_DECIMALS)))


def historical_loss(outcomes: FloatArray, confidence: float = DEFAULT_CONFIDENCE) -> LossEstimate:
    """Résultats triés du pire au meilleur : la VaR est le k-ième pire, l'ES la moyenne des k pires.

    `outcomes` : rendements (VaR en part de la valeur) ou gains et pertes en montant.
    """
    ordered = np.sort(outcomes)
    worst = tail_size(ordered.size, confidence)
    return LossEstimate(
        value_at_risk=float(-ordered[worst - 1]),
        expected_shortfall=float(-np.mean(ordered[:worst])),
    )


def parametric_loss(returns: FloatArray, confidence: float = DEFAULT_CONFIDENCE) -> LossEstimate:
    """Loi normale de moyenne m et d'écart-type s : VaR = z·s - m ; ES = s·φ(z) / (1 - niveau) - m,
    z le quantile de la loi normale au niveau de confiance (1,644854 à 95 %)."""
    mean = float(np.mean(returns))
    deviation = float(np.std(returns, ddof=1))
    normal = NormalDist()
    quantile = normal.inv_cdf(confidence)
    return LossEstimate(
        value_at_risk=quantile * deviation - mean,
        expected_shortfall=deviation * normal.pdf(quantile) / (1 - confidence) - mean,
    )


def covariance_factor(covariance: FloatArray) -> FloatArray:
    """Matrice L telle que L·Lᵀ = covariance : Cholesky, ou valeurs propres négatives ramenées à 0
    quand deux séries évoluent exactement ensemble (covariance seulement semi-définie)."""
    try:
        return np.linalg.cholesky(covariance)
    except np.linalg.LinAlgError:
        eigenvalues, eigenvectors = np.linalg.eigh(covariance)
        return eigenvectors * np.sqrt(np.clip(eigenvalues, 0.0, None))


def monte_carlo_loss(
    instrument_returns: FloatArray,
    exposures: FloatArray,
    confidence: float = DEFAULT_CONFIDENCE,
    simulations: int = MONTE_CARLO_SIMULATIONS,
    seed: int = MONTE_CARLO_SEED,
) -> LossEstimate:
    """Pertes simulées d'un portefeuille, en montant.

    `instrument_returns` : une ligne par journée, une colonne par instrument ; `exposures` : valeur
    de chaque position. Chaque journée simulée : r = μ + L·z (z normal centré réduit), puis gain
    = Σ exposition x r ; la VaR et l'ES sont lus sur ces gains comme pour la méthode historique.
    """
    means = np.mean(instrument_returns, axis=0)
    covariance = np.atleast_2d(np.cov(instrument_returns, rowvar=False, ddof=1))
    factor = covariance_factor(covariance)
    draws = np.random.default_rng(seed).standard_normal((simulations, means.size))
    simulated_returns = means + draws @ factor.T
    return historical_loss(simulated_returns @ exposures, confidence)
