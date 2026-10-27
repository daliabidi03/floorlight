"""Modèles de prix du mode Simulé (CLAUDE.md §5, fiches dans docs/formules.md).

Fonctions pures : elles reçoivent les tirages aléatoires (`shock`, loi normale centrée réduite)
au lieu de les tirer elles-mêmes, ce qui les rend testables avec des valeurs calculées à la main.
Calculs statistiques en `float` (CLAUDE.md §9) ; l'arrondi au pas de cotation se fait ensuite.

Unités : le temps `dt` est en années de séance (voir `WeeklySchedule.trading_seconds_per_year`),
les taux et volatilités sont annuels (0.20 = 20 %).
"""

import math
from collections import defaultdict
from collections.abc import Sequence

import numpy as np
from numpy.typing import NDArray

# Échelles τ essayées par les ajustements de Nelson-Siegel : de 0,1 à 10 ans, par pas de 0,05.
DECAY_TIME_GRID = np.round(np.arange(0.1, 10.01, 0.05), 2)


def gbm_step(price: float, drift: float, volatility: float, dt: float, shock: float) -> float:
    """Mouvement brownien géométrique, solution exacte sur un pas :

    S(t+dt) = S(t) · exp((μ - sigma²/2)·dt + sigma·√dt·Z)
    """
    return price * math.exp((drift - volatility**2 / 2) * dt + volatility * math.sqrt(dt) * shock)


def merton_jump_compensator(jump_mean: float, jump_volatility: float) -> float:
    """κ = E[e^J - 1] pour un saut J ~ N(μJ, sigmaJ²) : κ = exp(μJ + sigmaJ²/2) - 1.

    Retiré de la dérive pour que les sauts ne changent pas le rendement moyen μ.
    """
    return math.exp(jump_mean + jump_volatility**2 / 2) - 1


def merton_step(
    price: float,
    drift: float,
    volatility: float,
    jump_intensity: float,
    jump_mean: float,
    jump_volatility: float,
    dt: float,
    shock: float,
    jump_sizes: Sequence[float],
) -> float:
    """Diffusion à sauts de Merton (1976) sur un pas : un GBM plus des sauts de taille aléatoire.

    S(t+dt) = S(t) · exp((μ - sigma²/2 - λκ)·dt + sigma·√dt·Z + ΣJ)

    `jump_sizes` : les sauts survenus pendant le pas (leur nombre suit une loi de Poisson de
    paramètre λ·dt ; chaque taille suit N(μJ, sigmaJ²)). Liste vide : un pas de GBM compensé.
    """
    compensator = jump_intensity * merton_jump_compensator(jump_mean, jump_volatility)
    diffusion = (drift - volatility**2 / 2 - compensator) * dt + volatility * math.sqrt(dt) * shock
    return price * math.exp(diffusion + sum(jump_sizes))


def ornstein_uhlenbeck_step(
    value: float,
    mean_reversion: float,
    long_term_mean: float,
    volatility: float,
    dt: float,
    shock: float,
) -> float:
    """Processus d'Ornstein-Uhlenbeck (Vasicek pour un taux), solution exacte sur un pas :

    X(t+dt) = θ + (X(t) - θ)·e^(-κ·dt) + sigma·√((1 - e^(-2κ·dt)) / (2κ))·Z

    La valeur revient vers sa moyenne de long terme θ à la vitesse κ (demi-vie ln 2 / κ).
    """
    decay = math.exp(-mean_reversion * dt)
    spread = volatility * math.sqrt((1 - decay**2) / (2 * mean_reversion))
    return long_term_mean + (value - long_term_mean) * decay + spread * shock


def nelson_siegel_yield(
    maturity: float, level: float, slope: float, curvature: float, decay_time: float
) -> float:
    """Taux zéro-coupon de maturité `maturity` (années) d'une courbe de Nelson-Siegel (1987) :

    y(m) = β0 + β1·(1 - e^(-m/τ)) / (m/τ) + β2·((1 - e^(-m/τ)) / (m/τ) - e^(-m/τ))

    β0 : niveau (taux très long) ; β1 : pente (y(0) = β0 + β1) ; β2 : courbure ; τ : échelle.
    """
    if maturity <= 0:
        return level + slope
    ratio = maturity / decay_time
    loading = (1 - math.exp(-ratio)) / ratio
    return level + slope * loading + curvature * (loading - math.exp(-ratio))


def nelson_siegel_loadings(
    maturities: NDArray[np.float64], decay_time: float
) -> NDArray[np.float64]:
    """Matrice (n, 3) des coefficients de β0, β1, β2 pour chaque maturité (τ fixé)."""
    ratio = maturities / decay_time
    slope_loading = (1 - np.exp(-ratio)) / ratio
    curvature_loading = slope_loading - np.exp(-ratio)
    return np.column_stack([np.ones_like(maturities), slope_loading, curvature_loading])


def fit_nelson_siegel(
    maturities: Sequence[float], yields: Sequence[float], decay_times: Sequence[float] | None = None
) -> tuple[float, float, float, float]:
    """Ajuste (β0, β1, β2, τ) sur des taux observés, par moindres carrés.

    À τ fixé, le modèle est linéaire en β : moindres carrés ordinaires. On essaie une grille de τ
    (0,1 à 10 ans par défaut) et l'on garde celui dont l'erreur est la plus petite.
    """
    observed_maturities = np.asarray(maturities, dtype=np.float64)
    observed_yields = np.asarray(yields, dtype=np.float64)
    candidates = decay_times if decay_times is not None else DECAY_TIME_GRID
    best: tuple[float, float, float, float] | None = None
    best_error = math.inf
    for decay_time in candidates:
        loadings = nelson_siegel_loadings(observed_maturities, float(decay_time))
        betas, *_ = np.linalg.lstsq(loadings, observed_yields, rcond=None)
        error = float(np.sum((loadings @ betas - observed_yields) ** 2))
        if error < best_error:
            best_error = error
            best = (float(betas[0]), float(betas[1]), float(betas[2]), float(decay_time))
    if best is None:
        raise ValueError("aucune échelle τ à essayer")
    return best


def fit_common_decay_time(
    curves: Sequence[tuple[Sequence[float], Sequence[float]]],
    decay_times: Sequence[float] | None = None,
) -> float:
    """Échelle τ commune à toutes les courbes d'un historique (une courbe = maturités, taux).

    Chaque jour garde ses propres β ; τ est celui qui rend la plus petite la somme des erreurs au
    carré de tous les jours. Un τ ajusté jour par jour change d'un jour à l'autre, et un τ ajusté
    sur un seul jour peut tomber au bord de la grille : le niveau β0 devient alors mal défini et
    ses variations journalières n'ont plus de sens (constaté sur la courbe euro, ADR-007 D9).
    """
    # Les jours qui ont les mêmes maturités partagent la même matrice des coefficients.
    by_maturities: dict[tuple[float, ...], list[Sequence[float]]] = defaultdict(list)
    for maturities, yields in curves:
        by_maturities[tuple(maturities)].append(yields)
    groups = [
        (np.asarray(maturities, dtype=np.float64), np.asarray(rows, dtype=np.float64).T)
        for maturities, rows in by_maturities.items()
    ]
    candidates = decay_times if decay_times is not None else DECAY_TIME_GRID
    errors = []
    for decay_time in candidates:
        error = 0.0
        for group_maturities, group_yields in groups:
            loadings = nelson_siegel_loadings(group_maturities, float(decay_time))
            betas, *_ = np.linalg.lstsq(loadings, group_yields, rcond=None)
            error += float(np.sum((loadings @ betas - group_yields) ** 2))
        errors.append(error)
    if not errors:
        raise ValueError("aucune échelle τ à essayer")
    return float(candidates[int(np.argmin(errors))])


def cholesky_factor(correlation: NDArray[np.float64]) -> NDArray[np.float64]:
    """Facteur de Cholesky L (triangulaire inférieur) tel que L·Lᵀ = matrice de corrélation.

    Lève ValueError si la matrice n'est pas symétrique, n'a pas des 1 sur la diagonale ou n'est
    pas définie positive (des corrélations incohérentes entre elles).
    """
    if correlation.shape[0] != correlation.shape[1]:
        raise ValueError("la matrice de corrélation doit être carrée")
    if not np.allclose(correlation, correlation.T):
        raise ValueError("la matrice de corrélation doit être symétrique")
    if not np.allclose(np.diag(correlation), 1.0):
        raise ValueError("la diagonale d'une matrice de corrélation vaut 1")
    try:
        return np.linalg.cholesky(correlation)
    except np.linalg.LinAlgError as error:
        raise ValueError(
            "corrélations incohérentes : la matrice n'est pas définie positive"
        ) from error


def correlated_shocks(
    factor: NDArray[np.float64], independent: NDArray[np.float64]
) -> NDArray[np.float64]:
    """Tirages corrélés Z = L·ε, à partir de tirages indépendants ε ~ N(0, 1)."""
    return factor @ independent
