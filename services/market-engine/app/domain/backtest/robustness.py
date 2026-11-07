"""La robustesse d'une stratégie (EXT-14, EXT-15, ADR-040 D2 et D3, F-EXT-01 à 03).

Une stratégie réglée sur le passé paraît toujours bonne : plus on essaie, plus le meilleur essai
est flatteur par simple hasard. Ce module mesure ce hasard de deux façons : le ratio de Sharpe
dégonflé, et le rejeu sur des historiques rééchantillonnés.
"""

import math
from collections.abc import Sequence
from dataclasses import dataclass
from decimal import Decimal
from itertools import product
from statistics import NormalDist

import numpy as np
import numpy.typing as npt

from app.domain.backtest.engine import DailyBar
from app.domain.backtest.library import TemplateParameter

FloatArray = npt.NDArray[np.float64]

EULER_GAMMA = 0.5772156649
IN_SAMPLE_SHARE = 0.8
MIN_DEFLATED_SHARPE = 0.95
MIN_KEPT_SHARE = 0.5
GRID_FACTORS = (0.5, 0.75, 1.0, 1.25, 1.5)
MAX_GRID_TRIALS = 24
BLOCK_LENGTH = 20
PATH_COUNT = 200
# Assez fin pour une paire de devises à 0,0065
PRICE_QUANTUM = Decimal("0.00000001")
NORMAL = NormalDist()


def split_index(first_index: int, bar_count: int) -> int:
    """La première séance mise de côté : les 20 % les plus récents de la période."""
    sessions = bar_count - first_index
    return first_index + round(sessions * IN_SAMPLE_SHARE)


def expected_maximum_sharpe(trials: int, variance: float) -> float:
    """F-EXT-01 : le meilleur Sharpe attendu de `trials` essais sans aucun talent."""
    if trials <= 1:
        return 0.0
    first = NORMAL.inv_cdf(1 - 1 / trials)
    second = NORMAL.inv_cdf(1 - 1 / (trials * math.e))
    return math.sqrt(variance) * ((1 - EULER_GAMMA) * first + EULER_GAMMA * second)


def deflated_sharpe(
    sharpe: float,
    trials: int,
    variance: float,
    observations: int,
    skewness: float,
    kurtosis: float,
) -> float | None:
    """F-EXT-01 : la probabilité que le talent dépasse ce que le hasard des essais explique.

    Sharpe, variance et moments sont ceux des rendements journaliers, pas annualisés.
    """
    if observations < 2:
        return None
    room = 1 - skewness * sharpe + (kurtosis - 1) / 4 * sharpe**2
    if room <= 0:
        return None
    benchmark = expected_maximum_sharpe(trials, variance)
    return NORMAL.cdf((sharpe - benchmark) * math.sqrt(observations - 1) / math.sqrt(room))


def daily_moments(returns: FloatArray) -> tuple[float, float, float]:
    """Le Sharpe journalier, l'asymétrie et le kurtosis (3 pour une loi normale)."""
    deviation = float(returns.std())
    if deviation == 0:
        return 0.0, 0.0, 3.0
    centred = (returns - returns.mean()) / deviation
    return (
        float(returns.mean()) / deviation,
        float((centred**3).mean()),
        float((centred**4).mean()),
    )


def overfit_warning(
    in_sample: float | None, out_of_sample: float | None, deflated: float | None
) -> str | None:
    """F-EXT-02 : la règle écrite : la moitié du Sharpe perdue, ou un Sharpe dégonflé sous 95 %."""
    if in_sample is None or in_sample <= 0:
        return None
    if out_of_sample is None or out_of_sample < in_sample * MIN_KEPT_SHARE:
        return (
            "Attention : cette stratégie perd plus de la moitié de son Sharpe sur les séances "
            "qu'elle n'a pas vues. Elle a sans doute été trop réglée sur le passé."
        )
    if deflated is not None and deflated < MIN_DEFLATED_SHARPE:
        return (
            "Attention : avec autant d'essais, un tel résultat peut venir du hasard. Le Sharpe "
            "dégonflé reste sous 95 %."
        )
    return None


def parameter_grid(parameters: Sequence[TemplateParameter]) -> list[dict[str, float]]:
    """Les réglages essayés : autour de chaque valeur par défaut, dans ses bornes."""
    values = [
        sorted(
            {
                min(
                    max(
                        round(parameter.default * factor / parameter.step) * parameter.step,
                        parameter.minimum,
                    ),
                    parameter.maximum,
                )
                for factor in GRID_FACTORS
            }
        )
        for parameter in parameters
    ]
    grid = [
        dict(zip([parameter.name for parameter in parameters], combination, strict=True))
        for combination in product(*values)
    ]
    if len(grid) <= MAX_GRID_TRIALS:
        return grid
    chosen = np.linspace(0, len(grid) - 1, MAX_GRID_TRIALS).round().astype(int)
    return [grid[index] for index in chosen]


def _previous_close(bars: Sequence[DailyBar], index: int) -> float:
    """La clôture de la veille ; la toute première séance connue n'a que son ouverture."""
    return float(bars[index - 1].close if index > 0 else bars[index].open)


def resampled_bars(
    bars: Sequence[DailyBar],
    first_index: int,
    random: np.random.Generator,
    block_length: int = BLOCK_LENGTH,
) -> list[DailyBar]:
    """F-EXT-03 : un autre historique possible, par blocs de séances voisines tirés avec remise.

    Les blocs gardent ce qui lie des séances proches, comme les périodes agitées. Le calendrier et
    les séances d'amorçage restent ceux du réel : seuls les rendements changent de place.
    """
    days = range(first_index, len(bars))
    sessions = len(days)
    moves = [
        (
            float(bars[index].open) / _previous_close(bars, index),
            float(bars[index].close) / float(bars[index].open),
        )
        for index in days
    ]
    chosen: list[int] = []
    while len(chosen) < sessions:
        start = int(random.integers(sessions))
        chosen.extend((start + step) % sessions for step in range(block_length))
    path = list(bars[:first_index])
    close = _previous_close(bars, first_index)
    for day, pick in zip(days, chosen[:sessions], strict=True):
        overnight, intraday = moves[pick]
        opening = close * overnight
        close = opening * intraday
        path.append(
            DailyBar(
                bars[day].day,
                Decimal(str(opening)).quantize(PRICE_QUANTUM),
                Decimal(str(close)).quantize(PRICE_QUANTUM),
            )
        )
    return path


@dataclass(frozen=True)
class HistogramBar:
    low: float
    high: float
    share: float


def histogram_of(values: FloatArray, bins: int) -> list[HistogramBar]:
    shares, edges = np.histogram(values, bins=bins)
    return [
        HistogramBar(float(edges[index]), float(edges[index + 1]), float(share / values.size))
        for index, share in enumerate(shares)
    ]


def rank_of(value: float, values: FloatArray) -> float:
    """La part des chemins qui font moins bien que `value`."""
    return float((values < value).mean())


def fan_sentence(actual: float, returns: FloatArray) -> str:
    """Le backtest réel n'est qu'un chemin : où tombe-t-il parmi les autres ?"""
    low, high = np.percentile(returns, [5, 95])
    rank = rank_of(actual, returns)
    position = f"{rank * 100:.0f}".replace(".", ",")
    bounds = f"de {_percent(float(low))} à {_percent(float(high))}"
    return (
        f"Neuf chemins sur dix finissent {bounds} ; "
        f"le backtest réel fait mieux que {position} % d'entre eux."
    )


def _percent(value: float) -> str:
    sign = "+" if value >= 0 else "-"
    return f"{sign}{abs(value) * 100:.1f} %".replace(".", ",")
