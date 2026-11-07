"""Les cours d'un scénario, générés au départ d'une partie (FOR-05 ; ADR-025 D3).

Fiche : docs/formules.md, F-SCN-01.

Pour chaque actif et chaque phase de n séances : rendement logarithmique de la séance i =
ln(1 + mouvement de la phase) / n + (volatilité / √252) · (e_i - moyenne des e), avec e_i tirés
d'une loi normale par la graine de la partie. Le bruit est centré sur la phase : chaque phase finit
exactement sur son mouvement, la volatilité ne dessine que le chemin. Tout le monde vit donc la même
histoire ; seul le détail des séances change d'une partie à l'autre. Calcul en nombres à virgule
flottante, cours arrondis au centime pour l'affichage et l'exécution (CLAUDE.md §9).
"""

import math
from collections.abc import Mapping, Sequence
from decimal import ROUND_HALF_EVEN, Decimal

import numpy as np

from app.domain.risk_metrics import TRADING_DAYS_PER_YEAR
from app.domain.scenarios.definition import STARTING_PRICE, Scenario

CENT = Decimal("0.01")


def generate_closes(scenario: Scenario, seed: int) -> tuple[dict[str, Decimal], ...]:
    """Clôture de chaque actif, de la séance 0 (le départ, à 100) à la dernière séance."""
    generator = np.random.default_rng(seed)
    current = {asset.code: float(STARTING_PRICE) for asset in scenario.assets}
    rows: list[dict[str, Decimal]] = [_rounded(current)]
    for phase in scenario.phases:
        steps: dict[str, list[float]] = {}
        for asset in scenario.assets:
            move = phase.moves[asset.code]
            draws = generator.standard_normal(phase.sessions)
            centred = draws - draws.mean()
            drift = math.log1p(move.total_return) / phase.sessions
            daily_volatility = move.volatility / math.sqrt(TRADING_DAYS_PER_YEAR)
            steps[asset.code] = [drift + daily_volatility * float(noise) for noise in centred]
        for session in range(phase.sessions):
            for code, log_returns in steps.items():
                current[code] *= math.exp(log_returns[session])
            rows.append(_rounded(current))
    return tuple(rows)


def rebased_closes(
    closes_by_asset: Mapping[str, Sequence[Decimal]],
) -> tuple[dict[str, Decimal], ...]:
    """F-SCN-04 : des cours réels ramenés à 100 à la première séance, comme un scénario généré.
    L'échelle change, jamais les rendements : l'arrondi au centime reste celui des scénarios."""
    sessions = len(next(iter(closes_by_asset.values())))
    return tuple(
        _rounded(
            {
                code: float(STARTING_PRICE) * float(closes[index]) / float(closes[0])
                for code, closes in closes_by_asset.items()
            }
        )
        for index in range(sessions)
    )


def _rounded(prices: dict[str, float]) -> dict[str, Decimal]:
    return {
        code: Decimal(str(price)).quantize(CENT, rounding=ROUND_HALF_EVEN)
        for code, price in prices.items()
    }
