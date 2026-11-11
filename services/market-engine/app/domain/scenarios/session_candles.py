"""Les chandeliers d'une partie (EXT-82). Fiche : docs/formules.md, F-SCN-05.

Une crise réelle montre ses vraies bougies journalières, ramenées à 100 comme ses clôtures
(F-SCN-04). Un scénario généré n'a que des clôtures : sa bougie s'ouvre sur la clôture précédente
(le prix auquel la partie exécute les ordres de la séance) et se ferme sur la clôture de la séance ;
entre les deux, un pont brownien de la volatilité de la phase dessine le chemin, et donc le plus
haut et le plus bas. Le pont est tiré par la graine de la partie et le numéro de la séance : la même
partie montre toujours les mêmes bougies, et les clôtures ne changent pas.
"""

import math
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import ROUND_HALF_EVEN, Decimal

import numpy as np

from app.domain.risk_metrics import TRADING_DAYS_PER_YEAR
from app.domain.scenarios.definition import STARTING_PRICE, Scenario

CENT = Decimal("0.01")
# Pas du chemin dans une séance : assez pour dessiner un plus haut et un plus bas crédibles
BRIDGE_STEPS = 16


@dataclass(frozen=True, slots=True)
class SessionCandle:
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal


def _cents(price: float) -> Decimal:
    return max(CENT, Decimal(str(price)).quantize(CENT, rounding=ROUND_HALF_EVEN))


def _bridge(generator: np.random.Generator, volatility: float) -> np.ndarray:
    """Un pont brownien de BRIDGE_STEPS pas, nul au départ et à l'arrivée."""
    step_deviation = volatility / math.sqrt(TRADING_DAYS_PER_YEAR) / math.sqrt(BRIDGE_STEPS)
    walk = np.concatenate(([0.0], np.cumsum(generator.standard_normal(BRIDGE_STEPS))))
    share = np.linspace(0.0, 1.0, BRIDGE_STEPS + 1)
    bridge: np.ndarray = (walk - share * walk[-1]) * step_deviation
    return bridge


def simulated_candles(
    scenario: Scenario,
    closes: Sequence[Mapping[str, Decimal]],
    seed: int,
    up_to: int,
) -> list[dict[str, SessionCandle]]:
    """Les bougies des séances 1 à `up_to` d'un scénario généré."""
    rows: list[dict[str, SessionCandle]] = []
    share = np.linspace(0.0, 1.0, BRIDGE_STEPS + 1)
    for session in range(1, up_to + 1):
        phase = scenario.phases[scenario.phase_of(session)]
        generator = np.random.default_rng([seed, session])
        row: dict[str, SessionCandle] = {}
        for asset in scenario.assets:
            opening = closes[session - 1][asset.code]
            closing = closes[session][asset.code]
            start, end = math.log(float(opening)), math.log(float(closing))
            bridge = _bridge(generator, phase.moves[asset.code].volatility)
            prices = np.exp(start + share * (end - start) + bridge)
            row[asset.code] = SessionCandle(
                open=opening,
                high=max(_cents(float(prices.max())), opening, closing),
                low=min(_cents(float(prices.min())), opening, closing),
                close=closing,
            )
        rows.append(row)
    return rows


@dataclass(frozen=True, slots=True)
class RealBar:
    """Une bougie réelle, ou la dernière clôture répétée un jour où sa place était fermée."""

    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal


def rebased_candles(
    bars_by_asset: Mapping[str, Sequence[RealBar]],
) -> list[dict[str, SessionCandle]]:
    """F-SCN-04 appliquée aux bougies : chaque prix * 100 / la clôture du premier jour, comme les
    clôtures de la partie. Le premier jour est la base : les bougies commencent à la séance 1."""
    sessions = len(next(iter(bars_by_asset.values())))

    def rebased(price: Decimal, base: Decimal) -> Decimal:
        # Même calcul que rebased_closes : la clôture d'une bougie est celle de la partie
        return _cents(float(STARTING_PRICE) * float(price) / float(base))

    return [
        {
            code: SessionCandle(
                open=rebased(bars[index].open, bars[0].close),
                high=rebased(bars[index].high, bars[0].close),
                low=rebased(bars[index].low, bars[0].close),
                close=rebased(bars[index].close, bars[0].close),
            )
            for code, bars in bars_by_asset.items()
        }
        for index in range(1, sessions)
    ]
