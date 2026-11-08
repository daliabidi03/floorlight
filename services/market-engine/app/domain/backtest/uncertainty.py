"""Le test face à l'incertitude (EXT-35, F-EXT-13 à F-EXT-17).

Un backtest raconte une seule histoire. Ce test rejoue la même stratégie, avec le même modèle
d'exécution, sur d'autres histoires possibles : des historiques rééchantillonnés par blocs
(F-EXT-03), des chemins de GBM et de Merton calibrés sur le passé de l'instrument (synthétiques,
étiquetés), des sous-périodes successives (walk-forward), d'autres réglages et d'autres frais. Il
en tire la probabilité de perte, la moyenne des 5 % les pires, et un verdict « robuste » ou
« fragile » selon une règle écrite (`verdict_of`).
"""

import math
from collections.abc import Callable, Sequence
from dataclasses import dataclass, replace
from decimal import Decimal

import numpy as np
import numpy.typing as npt

from app.domain.backtest.engine import DailyBar, InstrumentCosts
from app.domain.backtest.library import StrategyTemplate
from app.domain.price_models import gbm_step, merton_jump_compensator, merton_step

FloatArray = npt.NDArray[np.float64]

# Un saut : un rendement journalier à plus de 3 écarts-types de la moyenne (F-EXT-14)
JUMP_THRESHOLD_SIGMAS = 3.0
WALK_FORWARD_FOLDS = 4
FEE_MULTIPLIERS = (0.0, 1.0, 2.0, 3.0)
PARAMETER_FACTORS = (0.75, 1.25)
WORST_SHARE = 0.05
# La règle du verdict (F-EXT-17)
MAX_LOSS_PROBABILITY = 0.40
MIN_WINNING_FOLD_SHARE = 0.5
STRESSED_FEE_MULTIPLIER = 2.0
PRICE_QUANTUM = Decimal("0.00000001")
ONE_DAY = 1.0


@dataclass(frozen=True, slots=True)
class GbmCalibration:
    """F-EXT-13 : dérive et volatilité journalières, tirées des rendements logarithmiques."""

    drift: float
    volatility: float


@dataclass(frozen=True, slots=True)
class MertonCalibration:
    """F-EXT-14 : la diffusion des séances ordinaires, et des sauts aux séances extrêmes."""

    drift: float
    volatility: float
    jump_intensity: float
    jump_mean: float
    jump_volatility: float


@dataclass(frozen=True, slots=True)
class Criterion:
    label: str
    is_met: bool | None
    explanation: str


@dataclass(frozen=True, slots=True)
class Verdict:
    is_robust: bool
    criteria: tuple[Criterion, ...]
    sentence: str


def log_returns(bars: Sequence[DailyBar], first_index: int) -> FloatArray:
    """Les rendements logarithmiques de clôture à clôture, sur la période testée."""
    closes = np.array([float(bar.close) for bar in bars[max(first_index - 1, 0) :]])
    return np.diff(np.log(closes))


def calibrate_gbm(returns: FloatArray) -> GbmCalibration:
    """F-EXT-13 : m et s, moyenne et écart-type des rendements log ; μ = m + s²/2."""
    mean = float(np.mean(returns))
    volatility = float(np.std(returns, ddof=1))
    return GbmCalibration(drift=mean + volatility**2 / 2, volatility=volatility)


def calibrate_merton(returns: FloatArray) -> MertonCalibration:
    """F-EXT-14 : les séances à plus de 3 écarts-types sont des sauts ; λ leur fréquence, μJ et
    sigmaJ leur moyenne et leur écart-type ; la diffusion est calibrée sur les autres séances, et
    sa dérive compensée (λκ) pour que les sauts ne changent pas la moyenne des séances
    ordinaires."""
    mean = float(np.mean(returns))
    spread = float(np.std(returns, ddof=1))
    is_jump = np.abs(returns - mean) > JUMP_THRESHOLD_SIGMAS * spread
    jumps = returns[is_jump]
    ordinary = returns[~is_jump]
    jump_mean = float(np.mean(jumps)) if jumps.size > 0 else 0.0
    jump_volatility = float(np.std(jumps, ddof=1)) if jumps.size > 1 else 0.0
    intensity = float(jumps.size / returns.size)
    volatility = float(np.std(ordinary, ddof=1))
    compensator = intensity * merton_jump_compensator(jump_mean, jump_volatility)
    return MertonCalibration(
        drift=float(np.mean(ordinary)) + volatility**2 / 2 + compensator,
        volatility=volatility,
        jump_intensity=intensity,
        jump_mean=jump_mean,
        jump_volatility=jump_volatility,
    )


def gbm_path_step(calibration: GbmCalibration) -> Callable[[float, np.random.Generator], float]:
    def step(price: float, random: np.random.Generator) -> float:
        shock = float(random.standard_normal())
        return gbm_step(price, calibration.drift, calibration.volatility, ONE_DAY, shock)

    return step


def merton_path_step(
    calibration: MertonCalibration,
) -> Callable[[float, np.random.Generator], float]:
    def step(price: float, random: np.random.Generator) -> float:
        shock = float(random.standard_normal())
        count = int(random.poisson(calibration.jump_intensity))
        sizes = [
            float(random.normal(calibration.jump_mean, calibration.jump_volatility))
            for _ in range(count)
        ]
        return merton_step(
            price,
            calibration.drift,
            calibration.volatility,
            calibration.jump_intensity,
            calibration.jump_mean,
            calibration.jump_volatility,
            ONE_DAY,
            shock,
            sizes,
        )

    return step


def simulated_bars(
    bars: Sequence[DailyBar],
    first_index: int,
    step: Callable[[float, np.random.Generator], float],
    random: np.random.Generator,
) -> list[DailyBar]:
    """Un chemin synthétique sur le calendrier réel : chaque séance ouvre au cours de la veille et
    clôture au pas tiré du modèle. Les séances d'amorçage restent les vraies."""
    path = list(bars[:first_index])
    close = float(bars[first_index - 1].close if first_index > 0 else bars[0].open)
    for bar in bars[first_index:]:
        opening = close
        close = step(close, random)
        path.append(
            DailyBar(
                bar.day,
                Decimal(str(opening)).quantize(PRICE_QUANTUM),
                Decimal(str(close)).quantize(PRICE_QUANTUM),
            )
        )
    return path


def walk_forward_windows(first_index: int, bar_count: int) -> list[tuple[int, int]]:
    """F-EXT-15 : la période coupée en sous-périodes successives de même longueur, (début, fin
    exclue) ; la stratégie y est rejouée telle quelle, sans être réglée à nouveau."""
    sessions = bar_count - first_index
    edges = [
        first_index + round(sessions * fold / WALK_FORWARD_FOLDS)
        for fold in range(WALK_FORWARD_FOLDS + 1)
    ]
    return [(edges[fold], edges[fold + 1]) for fold in range(WALK_FORWARD_FOLDS)]


def scaled_costs(costs: InstrumentCosts, multiplier: float) -> InstrumentCosts:
    """Les mêmes frais multipliés : fourchette, courtage et impact ; 0 : sans frais."""
    factor = Decimal(str(multiplier))
    parameters = costs.parameters
    return replace(
        costs,
        parameters=replace(
            parameters,
            spread_bps=parameters.spread_bps * factor,
            commission_bps=parameters.commission_bps * factor,
            impact_coefficient=parameters.impact_coefficient * factor,
        ),
    )


def neighbour_settings(
    template: StrategyTemplate, chosen: dict[str, float]
) -> list[tuple[str, float, dict[str, float]]]:
    """Chaque réglage changé seul de ±25 %, dans ses bornes et à son pas ; un réglage qui ne bouge
    pas (déjà à sa borne) n'est pas rejoué."""
    settings: list[tuple[str, float, dict[str, float]]] = []
    for parameter in template.parameters:
        current = chosen[parameter.name]
        for factor in PARAMETER_FACTORS:
            stepped = round(current * factor / parameter.step) * parameter.step
            value = min(parameter.maximum, max(parameter.minimum, stepped))
            if value != current:
                settings.append((parameter.label, value, {**chosen, parameter.name: value}))
    return settings


def loss_probability(returns: FloatArray) -> float:
    """F-EXT-16 : la part des histoires qui finissent en perte."""
    return float(np.mean(returns < 0))


def worst_share_average(returns: FloatArray, share: float = WORST_SHARE) -> float:
    """F-EXT-16 : la moyenne des 5 % les pires rendements (au moins une histoire)."""
    count = max(1, math.ceil(returns.size * share))
    return float(np.mean(np.sort(returns)[:count]))


def verdict_of(
    all_returns: FloatArray,
    fold_returns: Sequence[float],
    stressed_fee_return: float,
    neighbour_returns: Sequence[float],
) -> Verdict:
    """F-EXT-17 : robuste si chaque critère applicable est rempli, fragile sinon."""
    probability = loss_probability(all_returns)
    winning = sum(1 for value in fold_returns if value > 0)
    criteria = (
        Criterion(
            "Probabilité de perte",
            probability <= MAX_LOSS_PROBABILITY,
            f"{_percent(probability)} des histoires finissent en perte "
            f"(au plus {_percent(MAX_LOSS_PROBABILITY)} pour être robuste).",
        ),
        Criterion(
            "Sous-périodes",
            winning / len(fold_returns) >= MIN_WINNING_FOLD_SHARE,
            f"{winning} sous-période{'s' if winning > 1 else ''} gagnante"
            f"{'s' if winning > 1 else ''} sur {len(fold_returns)} "
            "(au moins la moitié pour être robuste).",
        ),
        Criterion(
            "Frais doublés",
            stressed_fee_return > 0,
            f"Avec des frais deux fois plus élevés, le rendement est de "
            f"{_signed_percent(stressed_fee_return)} (positif pour être robuste).",
        ),
        _neighbours_criterion(neighbour_returns),
    )
    failed = [criterion.label.lower() for criterion in criteria if criterion.is_met is False]
    is_robust = not failed
    sentence = (
        "Robuste : chaque critère est rempli ; le résultat ne tient pas qu'à la chance du passé."
        if is_robust
        else "Fragile : " + ", ".join(failed) + " ; le résultat du backtest dépend trop de "
        "l'histoire exacte du passé."
    )
    return Verdict(is_robust, criteria, sentence)


def _neighbours_criterion(neighbour_returns: Sequence[float]) -> Criterion:
    if not neighbour_returns:
        return Criterion(
            "Réglages voisins", None, "Sans objet : cette stratégie n'a pas de réglage."
        )
    worst = min(neighbour_returns)
    return Criterion(
        "Réglages voisins",
        worst > 0,
        f"Le pire des réglages voisins (chacun à ±25 %) donne {_signed_percent(worst)} "
        "(positif pour être robuste).",
    )


def _percent(fraction: float) -> str:
    return f"{fraction * 100:.0f} %".replace(".", ",")


def _signed_percent(fraction: float) -> str:
    sign = "+" if fraction >= 0 else "-"
    return f"{sign}{abs(fraction) * 100:.1f} %".replace(".", ",")
