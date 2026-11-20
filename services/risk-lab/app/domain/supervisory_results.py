"""Les résultats officiels des superviseurs, banque par banque, et la comparaison aux pairs
(EXT-136, EXT-141, F-ST-23).

Ce sont les chiffres publiés par l'EBA (stress test européen 2025, scénario adverse) et par la
Réserve fédérale (stress test 2026, scénario sévèrement adverse). Notre chaîne ne les recalcule
pas : elle s'y compare.

**La comparaison aux pairs** situe la baisse de solvabilité d'une banque du simulateur dans la
distribution des baisses publiées : « plus forte que 80 % des banques européennes ». Deux limites,
dites à l'écran : nos banques sont mesurées par le ratio de solvabilité de la BCT (fonds propres
totaux), les superviseurs par le ratio CET1 ; et chaque superviseur a son propre scénario.
"""

from dataclasses import dataclass
from enum import StrEnum

PERCENT = 100.0


class Authority(StrEnum):
    EBA = "EBA"
    FED = "FED"
    BOE = "BOE"


class MinimumOrigin(StrEnum):
    """Le minimum de CET1 : publié par le superviseur, ou calculé ici sur ses chiffres."""

    PUBLISHED = "PUBLISHED"
    COMPUTED = "COMPUTED"


@dataclass(frozen=True)
class SupervisoryResult:
    authority: Authority
    exercise: str
    published_on: str
    scenario: str
    bank_name: str
    country: str
    identifier: str
    cet1_start: float
    # La Banque d'Angleterre ne publie pas le ratio de fin de scénario : `None`
    cet1_end: float | None
    cet1_min: float
    minimum_origin: MinimumOrigin

    @property
    def depletion(self) -> float:
        """La baisse du CET1 au plus bas, en points (le chiffre que les superviseurs commentent)."""
        return (self.cet1_start - self.cet1_min) * PERCENT


@dataclass(frozen=True)
class PeerPosition:
    authority: Authority
    scenario: str
    banks: int
    median_depletion: float
    first_quartile: float
    third_quartile: float
    # Part des banques publiées dont la baisse est plus faible que celle de notre banque
    share_less_hit: float


def quantile(values: list[float], share: float) -> float:
    """Quantile par interpolation linéaire entre rangs (la méthode par défaut de NumPy)."""
    ordered = sorted(values)
    position = (len(ordered) - 1) * share
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    return ordered[lower] + (ordered[upper] - ordered[lower]) * (position - lower)


def peer_position(depletion: float, results: list[SupervisoryResult]) -> PeerPosition:
    """F-ST-23 : où tombe une baisse de solvabilité parmi celles d'un exercice publié."""
    depletions = [result.depletion for result in results]
    less_hit = sum(1 for value in depletions if value < depletion)
    return PeerPosition(
        authority=results[0].authority,
        scenario=results[0].scenario,
        banks=len(depletions),
        median_depletion=quantile(depletions, 0.5),
        first_quartile=quantile(depletions, 0.25),
        third_quartile=quantile(depletions, 0.75),
        share_less_hit=less_hit / len(depletions),
    )
