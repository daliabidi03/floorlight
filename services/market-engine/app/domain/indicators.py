"""Indicateurs d'analyse technique (ANA-01, fiches F-ANA-01 à F-ANA-05).

Fonctions pures sur des séries de prix (calculs statistiques en `float`, CLAUDE.md §9). Chaque
série rendue a la longueur de l'entrée : `None` tant que l'indicateur n'est pas défini (pas
encore assez de bougies), jamais une valeur inventée.

Lissages utilisés :
- moyenne mobile simple (SMA) : moyenne des `n` dernières valeurs ;
- moyenne mobile exponentielle (EMA) : alpha = 2 / (n + 1), amorcée par la SMA des `n` premières ;
- lissage de Wilder (RSI, ATR) : alpha = 1 / n, amorcé par la moyenne des `n` premières.
"""

import itertools
import math
from collections.abc import Sequence
from dataclasses import dataclass

Series = list[float | None]

# Seuils usuels du RSI (Wilder, 1978) : au-dessus de 70, surachat ; au-dessous de 30, survente.
RSI_OVERBOUGHT = 70.0
RSI_OVERSOLD = 30.0
MAX_RSI = 100.0


def _empty(length: int) -> Series:
    return [None] * length


def sma(values: Sequence[float], period: int) -> Series:
    """Moyenne des `period` dernières valeurs (F-ANA-01)."""
    result = _empty(len(values))
    for index in range(period - 1, len(values)):
        window = values[index - period + 1 : index + 1]
        result[index] = sum(window) / period
    return result


def _smoothed(values: Sequence[float], period: int, weight: float) -> Series:
    """Lissage exponentiel de poids `weight`, amorcé par la moyenne des `period` premières."""
    result = _empty(len(values))
    if len(values) < period:
        return result
    current = sum(values[:period]) / period
    result[period - 1] = current
    for index in range(period, len(values)):
        current = weight * values[index] + (1 - weight) * current
        result[index] = current
    return result


def ema(values: Sequence[float], period: int) -> Series:
    """Moyenne mobile exponentielle, alpha = 2 / (période + 1) (F-ANA-01)."""
    return _smoothed(values, period, 2 / (period + 1))


def wilder(values: Sequence[float], period: int) -> Series:
    """Lissage de Wilder, alpha = 1 / période (RSI, ATR)."""
    return _smoothed(values, period, 1 / period)


def rsi(closes: Sequence[float], period: int) -> Series:
    """Indice de force relative de Wilder, entre 0 et 100 (F-ANA-02).

    RS = moyenne lissée des hausses / moyenne lissée des baisses ; RSI = 100 - 100 / (1 + RS).
    Sans aucune baisse sur la période, le RSI vaut 100.
    """
    result = _empty(len(closes))
    changes = [current - previous for previous, current in itertools.pairwise(closes)]
    gains = wilder([max(change, 0.0) for change in changes], period)
    losses = wilder([max(-change, 0.0) for change in changes], period)
    for index, (gain, loss) in enumerate(zip(gains, losses, strict=True)):
        if gain is None or loss is None:
            continue
        result[index + 1] = MAX_RSI if loss == 0 else MAX_RSI - MAX_RSI / (1 + gain / loss)
    return result


@dataclass(frozen=True, slots=True)
class Macd:
    line: Series
    signal: Series
    histogram: Series


def macd(closes: Sequence[float], fast: int, slow: int, signal_period: int) -> Macd:
    """MACD (Appel) : EMA rapide - EMA lente ; signal : EMA de la MACD ; histogramme (F-ANA-03)."""
    fast_ema = ema(closes, fast)
    slow_ema = ema(closes, slow)
    line: Series = [
        None if quick is None or slow_value is None else quick - slow_value
        for quick, slow_value in zip(fast_ema, slow_ema, strict=True)
    ]
    first = next((index for index, value in enumerate(line) if value is not None), len(line))
    defined = [value for value in line[first:] if value is not None]
    signal: Series = _empty(first) + ema(defined, signal_period)
    histogram: Series = [
        None if value is None or trigger is None else value - trigger
        for value, trigger in zip(line, signal, strict=True)
    ]
    return Macd(line, signal, histogram)


@dataclass(frozen=True, slots=True)
class Bands:
    middle: Series
    upper: Series
    lower: Series


def bollinger(closes: Sequence[float], period: int, width: float) -> Bands:
    """Bandes de Bollinger : SMA ± `width` écarts-types de la population (F-ANA-04)."""
    middle = sma(closes, period)
    upper = _empty(len(closes))
    lower = _empty(len(closes))
    for index, mean in enumerate(middle):
        if mean is None:
            continue
        window = closes[index - period + 1 : index + 1]
        deviation = math.sqrt(sum((value - mean) ** 2 for value in window) / period)
        upper[index] = mean + width * deviation
        lower[index] = mean - width * deviation
    return Bands(middle, upper, lower)


def true_ranges(
    highs: Sequence[float], lows: Sequence[float], closes: Sequence[float]
) -> list[float]:
    """Étendue vraie : max(H - B, |H - C veille|, |B - C veille|) ; le premier jour, H - B."""
    ranges = [highs[0] - lows[0]] if highs else []
    for index in range(1, len(highs)):
        previous_close = closes[index - 1]
        ranges.append(
            max(
                highs[index] - lows[index],
                abs(highs[index] - previous_close),
                abs(lows[index] - previous_close),
            )
        )
    return ranges


def atr(
    highs: Sequence[float], lows: Sequence[float], closes: Sequence[float], period: int
) -> Series:
    """Étendue moyenne vraie de Wilder, dans l'unité du prix (F-ANA-05)."""
    return wilder(true_ranges(highs, lows, closes), period)
