"""Validation walk-forward (ADR-028 D4, CLAUDE.md §10) : jamais de mélange aléatoire.

Le modèle est réentraîné au début de chaque bloc de `step` jours, sur les seules lignes dont la
cible était déjà connue ce jour-là : la ligne i a besoin de la clôture i + horizon, donc seules les
lignes i ≤ t - horizon servent à prédire le jour t (purge de l'horizon).
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class WalkForwardBlock:
    """Entraînement sur `0 … train_end - 1`, prédiction de `test_start … test_end - 1`."""

    train_end: int
    test_start: int
    test_end: int


def walk_forward_blocks(
    rows: int, min_train: int, step: int, horizon: int
) -> list[WalkForwardBlock]:
    """Les blocs d'une série de `rows` lignes ; le premier prédit la ligne `min_train + horizon`."""
    if min_train < 1 or step < 1 or horizon < 1:
        raise ValueError("Fenêtre, pas et horizon positifs attendus")
    blocks = []
    test_start = min_train + horizon
    while test_start < rows:
        test_end = min(test_start + step, rows)
        # Au jour test_start, la dernière cible connue est celle de la ligne test_start - horizon
        blocks.append(WalkForwardBlock(test_start - horizon + 1, test_start, test_end))
        test_start = test_end
    return blocks
