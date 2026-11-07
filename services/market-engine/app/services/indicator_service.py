"""Indicateurs d'un graphique (ANA-01), calculés côté serveur sur les mêmes bougies que le prix.

Les bougies de chauffe (avant la première affichée) sont chargées en plus, puis écartées : la
première valeur affichée est déjà juste, même pour un lissage exponentiel.
"""

from dataclasses import dataclass
from datetime import datetime

from app.domain.candles import Timeframe
from app.domain.indicator_specs import IndicatorKind, IndicatorSpec
from app.domain.indicators import Series, atr, bollinger, ema, macd, rsi, sma
from app.services.candle_service import CandleService

# Lisibilité (docs/02 §6 : pas plus de 6 séries sur un graphique) : 4 indicateurs à la fois.
# Le graphique en trace 4 au plus ; la lecture des indicateurs de la fiche en lit 6 (EXT-23)
MAX_INDICATORS = 6


@dataclass(frozen=True, slots=True)
class IndicatorLine:
    key: str
    label: str
    points: list[tuple[datetime, float]]


@dataclass(frozen=True, slots=True)
class IndicatorView:
    spec: IndicatorSpec
    lines: list[IndicatorLine]


class IndicatorService:
    def __init__(self, candles: CandleService) -> None:
        self.candles = candles

    def compute(
        self, symbol: str, timeframe: Timeframe, limit: int, specs: list[IndicatorSpec]
    ) -> list[IndicatorView]:
        warm_up = max(spec.warm_up for spec in specs)
        chart = self.candles.chart(symbol, timeframe, limit + warm_up)
        times = [item.candle.open_time for item in chart.candles]
        closes = [float(item.candle.close) for item in chart.candles]
        highs = [float(item.candle.high) for item in chart.candles]
        lows = [float(item.candle.low) for item in chart.candles]
        shown_from = max(0, len(times) - limit)
        views = []
        for spec in specs:
            series = _series(spec, closes, highs, lows)
            lines = [
                IndicatorLine(key, label, _points(times, values, shown_from))
                for key, label, values in series
            ]
            views.append(IndicatorView(spec, lines))
        return views


def _points(times: list[datetime], values: Series, shown_from: int) -> list[tuple[datetime, float]]:
    return [
        (moment, value)
        for moment, value in zip(times[shown_from:], values[shown_from:], strict=True)
        if value is not None
    ]


def _series(
    spec: IndicatorSpec, closes: list[float], highs: list[float], lows: list[float]
) -> list[tuple[str, str, Series]]:
    """(clé, libellé, valeurs) de chaque courbe de l'indicateur."""
    period = spec.periods[0]
    match spec.kind:
        case IndicatorKind.SMA:
            return [("sma", f"SMA {period}", sma(closes, period))]
        case IndicatorKind.EMA:
            return [("ema", f"EMA {period}", ema(closes, period))]
        case IndicatorKind.BOLLINGER:
            bands = bollinger(closes, period, spec.band_width or 2.0)
            return [
                ("upper", "Bande haute", bands.upper),
                ("middle", f"Moyenne {period}", bands.middle),
                ("lower", "Bande basse", bands.lower),
            ]
        case IndicatorKind.RSI:
            return [("rsi", f"RSI {period}", rsi(closes, period))]
        case IndicatorKind.MACD:
            fast, slow, signal_period = spec.periods
            result = macd(closes, fast, slow, signal_period)
            return [
                ("macd", "MACD", result.line),
                ("signal", f"Signal {signal_period}", result.signal),
                ("histogram", "Histogramme", result.histogram),
            ]
        case IndicatorKind.ATR:
            return [("atr", f"ATR {period}", atr(highs, lows, closes, period))]
