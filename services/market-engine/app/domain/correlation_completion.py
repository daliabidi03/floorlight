"""Corrélations d'un marché dont certains facteurs n'ont pas d'historique réel (F-MKT-17).

Un instrument ajouté par l'administrateur (ADM-02, ADR-007 D20) n'a qu'un historique
synthétique : l'estimation sur l'historique réel (F-MKT-13) ne le couvre pas. Plutôt que de
revenir aux corrélations par défaut pour tout le marché, on garde l'estimation pour les facteurs
qu'elle couvre, et l'on prend les corrélations par défaut pour les nouveaux.

Les deux blocs sont valides (définis positifs) mais leur assemblage peut ne pas l'être : les
corrélations entre nouveaux et anciens facteurs sont alors atténuées par pas de 5 %. À zéro, la
matrice est diagonale par blocs, donc valide : la recherche s'arrête toujours.
"""

from collections.abc import Sequence

import numpy as np
from numpy.typing import NDArray

from app.domain.correlation_defaults import is_positive_definite
from app.domain.correlation_estimate import CorrelationEstimate

# Part gardée des corrélations croisées : 100 %, 95 %, …, 0 %
ATTENUATION_STEPS = 20


def complete_correlation(
    drivers: Sequence[str], estimate: CorrelationEstimate, defaults: NDArray[np.float64]
) -> NDArray[np.float64]:
    """Matrice des `drivers` : l'estimation pour les facteurs qu'elle couvre, `defaults` (même
    ordre que `drivers`) pour les autres et pour leurs corrélations croisées, atténuées s'il le
    faut."""
    index = {driver: position for position, driver in enumerate(estimate.drivers)}
    covered = [position for position, driver in enumerate(drivers) if driver in index]
    new = [position for position, driver in enumerate(drivers) if driver not in index]
    matrix = np.array(defaults, dtype=np.float64, copy=True)
    estimated = [index[drivers[position]] for position in covered]
    matrix[np.ix_(covered, covered)] = estimate.matrix[np.ix_(estimated, estimated)]
    cross = defaults[np.ix_(covered, new)]
    for step in range(ATTENUATION_STEPS, -1, -1):
        kept = step / ATTENUATION_STEPS
        matrix[np.ix_(covered, new)] = kept * cross
        matrix[np.ix_(new, covered)] = kept * cross.T
        if is_positive_definite(matrix):
            break
    return matrix
