"""Modèle d'une paire et règles du trading de paires (FOR-04 ; ADR-024 D4).

Fiche : docs/formules.md, F-STR-07.

Sur la période de formation seulement : ln A = alpha + bêta · ln B par les moindres carrés ; écart
s = ln A - bêta · ln B, de moyenne m et d'écart-type e (n - 1). Ensuite, chaque jour, l'écart
réduit z = (s - m) / e dit si l'écart est anormalement grand (z > seuil : A trop cher face à B)
ou petit (z < -seuil). Le modèle ne lit aucun cours après la formation : aucun biais
d'anticipation.
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass

import numpy as np

from app.domain.risk_metrics import simple_returns

MIN_FORMATION_DAYS = 60
MAX_FORMATION_DAYS = 250
MIN_ENTRY_Z = 1.0
MAX_ENTRY_Z = 3.0
MIN_EXIT_Z = 0.0
MAX_EXIT_Z = 1.0
MIN_STOP_Z = 2.5
MAX_STOP_Z = 6.0


@dataclass(frozen=True, slots=True)
class PairRules:
    """Séances de formation ; seuils de l'écart réduit pour entrer, sortir, et s'arrêter quand
    l'écart s'emballe (le lien entre les deux cours semble rompu)."""

    formation_days: int = 120
    entry_z: float = 2.0
    exit_z: float = 0.5
    stop_z: float = 4.0

    def __post_init__(self) -> None:
        if not MIN_FORMATION_DAYS <= self.formation_days <= MAX_FORMATION_DAYS:
            raise ValueError(
                f"Formation : entre {MIN_FORMATION_DAYS} et {MAX_FORMATION_DAYS} séances"
            )
        if not MIN_ENTRY_Z <= self.entry_z <= MAX_ENTRY_Z:
            raise ValueError("Seuil d'entrée : entre 1 et 3 écarts-types")
        if not MIN_EXIT_Z <= self.exit_z <= MAX_EXIT_Z:
            raise ValueError("Seuil de sortie : entre 0 et 1 écart-type")
        if not MIN_STOP_Z <= self.stop_z <= MAX_STOP_Z:
            raise ValueError("Seuil d'arrêt : entre 2,5 et 6 écarts-types")
        if self.exit_z >= self.entry_z:
            raise ValueError("Le seuil de sortie est sous le seuil d'entrée")
        if self.stop_z <= self.entry_z:
            raise ValueError("Le seuil d'arrêt est au-dessus du seuil d'entrée")


@dataclass(frozen=True, slots=True)
class PairModel:
    beta: float
    intercept: float
    spread_mean: float
    spread_std: float
    # Corrélation des rendements simples journaliers pendant la formation, pour l'écran
    returns_correlation: float

    def spread(self, close_a: float, close_b: float) -> float:
        return math.log(close_a) - self.beta * math.log(close_b)

    def z_score(self, close_a: float, close_b: float) -> float:
        return (self.spread(close_a, close_b) - self.spread_mean) / self.spread_std


def estimate_pair(closes_a: Sequence[float], closes_b: Sequence[float]) -> PairModel | None:
    """Le modèle de la paire sur les clôtures de formation ; None si un cours n'a pas bougé ou si
    bêta n'est pas positif (les deux cours ne montent pas ensemble : pas de paire à trader)."""
    log_a = np.log(np.asarray(closes_a, dtype=np.float64))
    log_b = np.log(np.asarray(closes_b, dtype=np.float64))
    if log_a.size < 2 or log_a.size != log_b.size or np.var(log_b) == 0 or np.var(log_a) == 0:
        return None
    beta, intercept = np.polyfit(log_b, log_a, 1)
    if beta <= 0:
        return None
    spread = log_a - beta * log_b
    spread_std = float(np.std(spread, ddof=1))
    if spread_std == 0:
        return None
    returns_a = simple_returns(np.asarray(closes_a, dtype=np.float64))
    returns_b = simple_returns(np.asarray(closes_b, dtype=np.float64))
    return PairModel(
        beta=float(beta),
        intercept=float(intercept),
        spread_mean=float(np.mean(spread)),
        spread_std=spread_std,
        returns_correlation=float(np.corrcoef(returns_a, returns_b)[0, 1]),
    )
