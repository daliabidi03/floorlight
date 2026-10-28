"""Score de diversification d'un portefeuille (RSK-03 ; docs/formules.md F-RSK-12).

Trois parts, sur 100 :
- 50 pour le nombre de positions de même taille équivalent (1 / HHI, F-RSK-08), plafonné à 10 ;
- 25 pour le nombre de classes d'actifs détenues (de 1 à 4) ;
- 25 pour la corrélation moyenne des positions (F-RSK-09) : 25 x (1 - corrélation moyenne,
  ramenée à 0 si elle est négative) ; 0 avec une seule position ou sans corrélation connue.

Niveau faible sous 40, moyen de 40 à 69, bon à partir de 70.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum

from app.domain.risk_metrics import herfindahl_index

POSITIONS_POINTS = 50.0
CLASSES_POINTS = 25.0
CORRELATION_POINTS = 25.0
FULL_POSITIONS = 10.0
TRADABLE_ASSET_CLASSES = 4
MEDIUM_FROM = 40
HIGH_FROM = 70


class DiversificationLevel(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


@dataclass(frozen=True, slots=True)
class Diversification:
    score: int
    level: DiversificationLevel
    effective_positions: float
    asset_classes: int
    average_correlation: float | None
    positions_points: float
    classes_points: float
    correlation_points: float


def average_correlation(matrix: Sequence[Sequence[float | None]]) -> float | None:
    """Moyenne simple des corrélations de chaque paire (hors diagonale) ; aucune si inconnues."""
    pairs = [
        value
        for row, line in enumerate(matrix)
        for column, value in enumerate(line)
        if column > row and value is not None
    ]
    return sum(pairs) / len(pairs) if pairs else None


def diversification_score(
    values: Sequence[float], asset_classes: Sequence[str], mean_correlation: float | None
) -> Diversification | None:
    """Score sur 100, arrondi au plus proche pair ; aucun sans position."""
    index = herfindahl_index(values)
    if index is None:
        return None
    effective = 1 / index
    classes = len(set(asset_classes))
    positions_points = POSITIONS_POINTS * min(effective, FULL_POSITIONS) / FULL_POSITIONS
    classes_points = (
        CLASSES_POINTS * (min(classes, TRADABLE_ASSET_CLASSES) - 1) / (TRADABLE_ASSET_CLASSES - 1)
    )
    correlation_points = (
        0.0
        if len(values) < 2 or mean_correlation is None
        else CORRELATION_POINTS * (1 - max(mean_correlation, 0.0))
    )
    score = round(positions_points + classes_points + correlation_points)
    return Diversification(
        score=score,
        level=_level(score),
        effective_positions=effective,
        asset_classes=classes,
        average_correlation=mean_correlation,
        positions_points=positions_points,
        classes_points=classes_points,
        correlation_points=correlation_points,
    )


def _level(score: int) -> DiversificationLevel:
    if score >= HIGH_FROM:
        return DiversificationLevel.HIGH
    if score >= MEDIUM_FROM:
        return DiversificationLevel.MEDIUM
    return DiversificationLevel.LOW
