"""Résumé des marchés de la page d'accueil (refonte visuelle 2, ADR-022) : variation de chaque
instrument sur une période, volatilité et activité, puis classements.

Calcul pur sur les séances journalières (clôture, plus haut, plus bas, volume), sans base ni réseau
(F-MKT-19 à F-MKT-22 de docs/formules.md).
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import date
from enum import StrEnum

import numpy as np

from app.domain.instrument import Instrument
from app.domain.quote_route import QuoteProvider
from app.domain.risk_metrics import annualized_volatility, simple_returns


class OverviewPeriod(StrEnum):
    ONE_DAY = "ONE_DAY"
    ONE_WEEK = "ONE_WEEK"
    ONE_MONTH = "ONE_MONTH"
    ONE_YEAR = "ONE_YEAR"
    SINCE_START = "SINCE_START"


# Séances de bourse d'une période ; aucune limite pour « Tout »
SESSIONS_IN_PERIOD: dict[OverviewPeriod, int | None] = {
    OverviewPeriod.ONE_DAY: 1,
    OverviewPeriod.ONE_WEEK: 5,
    OverviewPeriod.ONE_MONTH: 21,
    OverviewPeriod.ONE_YEAR: 252,
    OverviewPeriod.SINCE_START: None,
}
# Activité habituelle d'un instrument : les 60 séances qui précèdent la période (environ 3 mois)
VOLUME_BASELINE_SESSIONS = 60
# Au moins 20 séances avec un volume publié pour dire ce qui est habituel (EXT-240) : un historique
# synthétique (volume 0) ne compte pas comme une habitude
MIN_BASELINE_SESSIONS = 20
# Une courbe miniature n'a pas besoin de plus de points pour garder sa forme
SPARKLINE_POINTS = 60


@dataclass(frozen=True, slots=True)
class DailyBar:
    day: date
    close: float
    high: float
    low: float
    volume: float


@dataclass(frozen=True, slots=True)
class PeriodStatistics:
    """Mesures d'un instrument sur une période, à la date de la dernière séance connue."""

    period: OverviewPeriod
    start_day: date
    start_close: float
    end_day: date
    end_close: float
    # Variation simple, F-MKT-19
    change_ratio: float
    # 1 jour : amplitude de la séance (F-MKT-20) ; sinon volatilité annualisée (F-MKT-21)
    volatility: float | None
    # Volume moyen de la période sur son habitude (F-MKT-22) ; aucun sans volume publié
    relative_volume: float | None
    # L'historique est plus court que la période : la variation part de la première séance
    is_shorter_than_period: bool


def period_statistics(
    bars: Sequence[DailyBar], period: OverviewPeriod, session_in_progress: date | None = None
) -> PeriodStatistics | None:
    """Mesures de la période qui finit à la dernière séance de `bars` (triées dans le temps).

    La période de n séances part de la clôture de la séance qui la précède : une variation sur un
    jour compare la dernière clôture à la veille. Aucune mesure sans au moins deux séances, ou si le
    cours de départ n'est pas positif. `session_in_progress` : la journée de bourse en cours, dont
    le volume n'est pas encore complet (voir `relative_volume`).
    """
    if len(bars) < 2:
        return None
    sessions = SESSIONS_IN_PERIOD[period]
    window = list(bars) if sessions is None else list(bars[-(sessions + 1) :])
    start, end = window[0], window[-1]
    if start.close <= 0:
        return None
    if period is OverviewPeriod.ONE_DAY:
        volatility: float | None = (end.high - end.low) / start.close
    else:
        volatility = annualized_volatility(simple_returns([bar.close for bar in window]))
    return PeriodStatistics(
        period=period,
        start_day=start.day,
        start_close=start.close,
        end_day=end.day,
        end_close=end.close,
        change_ratio=end.close / start.close - 1,
        volatility=volatility,
        relative_volume=(
            None
            if sessions is None
            else relative_volume(bars, len(window) - 1, session_in_progress)
        ),
        is_shorter_than_period=sessions is not None and len(bars) < sessions + 1,
    )


def relative_volume(
    bars: Sequence[DailyBar], period_sessions: int, session_in_progress: date | None = None
) -> float | None:
    """Volume moyen des `period_sessions` dernières séances, rapporté au volume moyen des 60 séances
    d'avant (F-MKT-22). 1,0 : une activité habituelle ; 2,0 : deux fois plus d'échanges que
    d'habitude. Aucun si l'instrument ne publie pas de volume ou si l'habitude manque.

    Séances terminées seulement (EXT-240, AUD-03) : le volume de la séance en cours est partiel, et
    connu seulement aux lectures détaillées du fournisseur ; il n'est jamais comparé à des séances
    entières. Sur un jour, pendant la séance, il n'y a donc pas de mesure."""
    if session_in_progress is not None and bars and bars[-1].day == session_in_progress:
        bars = bars[:-1]
        period_sessions -= 1
    recent = (
        [bar.volume for bar in bars[-period_sessions:] if bar.volume > 0]
        if period_sessions > 0
        else []
    )
    before = bars[: len(bars) - period_sessions][-VOLUME_BASELINE_SESSIONS:]
    # Seules les séances au volume publié : un historique synthétique (0) n'est pas une habitude
    baseline = [bar.volume for bar in before if bar.volume > 0]
    if not recent or len(baseline) < MIN_BASELINE_SESSIONS:
        return None
    usual = float(np.mean(baseline))
    if usual <= 0:
        return None
    return float(np.mean(recent)) / usual


def change_since(start_close: float, last_close: float) -> float | None:
    """Variation simple entre un cours de départ et le dernier cours (F-MKT-19)."""
    return None if start_close <= 0 else last_close / start_close - 1


class Ranking(StrEnum):
    GAINERS = "GAINERS"
    LOSERS = "LOSERS"
    MOST_ACTIVE = "MOST_ACTIVE"
    MOST_VOLATILE = "MOST_VOLATILE"


@dataclass(frozen=True, slots=True)
class RankedInstrument:
    symbol: str
    change_ratio: float
    volatility: float | None
    relative_volume: float | None


def rank(items: Iterable[RankedInstrument], ranking: Ranking, limit: int) -> list[RankedInstrument]:
    """Les `limit` premiers d'un classement ; à égalité, l'ordre des symboles décide.

    Une hausse est une variation strictement positive, une baisse strictement négative : un
    instrument immobile n'est dans aucune des deux listes. Sans volume ou sans volatilité mesurés,
    un instrument n'entre pas dans le classement correspondant.
    """
    scored = [(value, item) for item in items if (value := _measure(item, ranking)) is not None]
    scored.sort(key=lambda pair: (-pair[0], pair[1].symbol))
    return [item for _, item in scored[:limit]]


def _measure(item: RankedInstrument, ranking: Ranking) -> float | None:
    """Ce qui classe l'instrument, du plus fort au plus faible ; aucun : il n'est pas classé."""
    if ranking is Ranking.GAINERS:
        return item.change_ratio if item.change_ratio > 0 else None
    if ranking is Ranking.LOSERS:
        return -item.change_ratio if item.change_ratio < 0 else None
    if ranking is Ranking.MOST_ACTIVE:
        return item.relative_volume
    return item.volatility


def is_publicly_displayable(instrument: Instrument) -> bool:
    """Un visiteur non connecté ne voit aucun cours de fournisseur tiers (ADR-015 D2, ADR-022 D1) :
    seuls les instruments simulés et les obligations calculées sur les courbes officielles."""
    route = instrument.quote_route
    return route is None or route.provider is QuoteProvider.OFFICIAL_CURVE


def downsample[Point](points: Sequence[Point], size: int = SPARKLINE_POINTS) -> list[Point]:
    """Au plus `size` points, régulièrement espacés, le premier et le dernier toujours gardés."""
    if len(points) <= size:
        return list(points)
    if size < 2:
        return [points[-1]]
    step = (len(points) - 1) / (size - 1)
    return [points[round(index * step)] for index in range(size)]
