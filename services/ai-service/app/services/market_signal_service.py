"""Les signaux de marché d'un instrument : son régime et ses anomalies (IA-PRD-03, ADR-028 D8).

Calculés à la demande sur trois ans de clôtures, sans modèle à entraîner à l'avance : tout
instrument du catalogue a les siens. Le z-score est la référence simple, l'Isolation Forest le
modèle ; les deux sont comparés sur les mêmes séances (CLAUDE.md §10). Le résultat d'un instrument
est gardé 10 minutes.
"""

import threading
from collections.abc import Callable
from concurrent.futures import Future
from dataclasses import dataclass, field
from datetime import datetime, timedelta

import numpy as np

from app.domain.explanation_text import anomaly_sentence
from app.domain.market_signals import (
    RegimeOfDay,
    RegimeSpan,
    ZScoreAnomaly,
    log_returns,
    regime_spans,
    regimes_by_day,
    zscore_anomalies,
    zscore_of_day,
)
from app.domain.training_data import DataSourceInfo, TrainingDataSource
from app.domain.trend_features import WARM_UP, build_dataset
from app.ml.anomaly_detection import ForestAnomaly, detect_anomalies
from app.ml.trend_explanations import FeatureContribution
from app.services.market_history_client import read_series

SIGNAL_SESSIONS = 756
CACHE_DURATION = timedelta(minutes=10)
ANOMALY_SEED = 42


@dataclass(frozen=True)
class MarketAnomaly:
    day: str
    log_return: float
    z_score: float | None
    is_zscore_anomaly: bool
    is_forest_anomaly: bool
    forest_score: float | None
    base_value: float | None
    contributions: list[FeatureContribution]
    sentence: str
    lime_weights: dict[str, float] = field(default_factory=dict)


@dataclass(frozen=True)
class DetectorComparison:
    tested_sessions: int
    first_tested_day: str | None
    zscore_anomalies: int
    forest_anomalies: int
    common_anomalies: int


@dataclass(frozen=True)
class MarketSignals:
    symbol: str
    last_day: str | None
    regime: RegimeOfDay | None
    regime_span: RegimeSpan | None
    regime_periods: list[RegimeSpan]
    anomalies: list[MarketAnomaly]
    comparison: DetectorComparison
    sources: list[DataSourceInfo]
    has_synthetic_days: bool
    computed_at: datetime


ZSCORE_SENTENCE = "Rendement à plus de 3 écarts types de sa moyenne des 60 séances précédentes."


def _merged(
    by_zscore: dict[str, ZScoreAnomaly],
    by_forest: dict[str, ForestAnomaly],
    returns_by_day: dict[str, tuple[float, float | None]],
) -> list[MarketAnomaly]:
    anomalies = []
    for day in sorted({*by_zscore, *by_forest}, reverse=True):
        forest = by_forest.get(day)
        contributions = [] if forest is None else forest.contributions
        log_return, z_score = returns_by_day[day]
        anomalies.append(
            MarketAnomaly(
                day=day,
                log_return=log_return,
                z_score=z_score,
                is_zscore_anomaly=day in by_zscore,
                is_forest_anomaly=forest is not None,
                forest_score=None if forest is None else forest.score,
                base_value=None if forest is None else forest.base_value,
                contributions=contributions,
                sentence=(
                    ZSCORE_SENTENCE
                    if forest is None
                    else anomaly_sentence({c.feature: c.contribution for c in contributions})
                ),
                lime_weights={} if forest is None else forest.lime_weights,
            )
        )
    return anomalies


class MarketSignalService:
    def __init__(self, history: TrainingDataSource, clock: Callable[[], datetime]) -> None:
        self.history = history
        self.clock = clock
        self._signals: dict[str, MarketSignals] = {}
        self._lock = threading.Lock()
        # Le calcul en cours de chaque instrument : un seul à la fois (AUD-21, EXT-241)
        self._pending: dict[str, Future[MarketSignals]] = {}

    def signals(self, symbol: str) -> MarketSignals:
        cached = self._fresh(symbol)
        if cached is not None:
            return cached
        # Trente sessions qui ouvrent la même fiche au même instant : la première calcule, les
        # autres attendent son résultat, succès ou échec, au lieu de relancer le calcul (sous
        # charge, chacun le relançait et le gateway répondait 504). Deux instruments se calculent
        # en parallèle ; le calcul fini, sa trace est retirée.
        with self._lock:
            pending = self._pending.get(symbol)
            is_owner = pending is None
            if pending is None:
                pending = Future()
                self._pending[symbol] = pending
        if not is_owner:
            return pending.result()
        try:
            signals = self._compute(symbol, self.clock())
        except BaseException as failure:
            pending.set_exception(failure)
            raise
        else:
            with self._lock:
                self._signals[symbol] = signals
            pending.set_result(signals)
            return signals
        finally:
            with self._lock:
                self._pending.pop(symbol, None)

    def _fresh(self, symbol: str) -> MarketSignals | None:
        """Le résultat gardé de l'instrument, s'il a moins de dix minutes (CACHE_DURATION)."""
        with self._lock:
            cached = self._signals.get(symbol)
        if cached is not None and self.clock() - cached.computed_at < CACHE_DURATION:
            return cached
        return None

    def _compute(self, symbol: str, now: datetime) -> MarketSignals:
        series = read_series(self.history, symbol, SIGNAL_SESSIONS)
        regimes = regimes_by_day(series.days, series.closes)
        periods = regime_spans(regimes)
        dataset = build_dataset(series.days, series.closes, series.volumes)
        detection = detect_anomalies(dataset, ANOMALY_SEED)
        tested_days = {dataset.days[row] for row in detection.tested_rows}
        by_forest = {anomaly.day: anomaly for anomaly in detection.anomalies}
        by_zscore = {
            anomaly.day: anomaly
            for anomaly in zscore_anomalies(series.days, series.closes)
            if anomaly.day in tested_days
        }
        returns = log_returns(np.asarray(series.closes, dtype=np.float64))
        returns_by_day = {
            dataset.days[row]: (
                float(dataset.daily_returns[row]),
                zscore_of_day(returns, row + WARM_UP - 1),
            )
            for row in detection.tested_rows
        }
        return MarketSignals(
            symbol=symbol,
            last_day=series.days[-1] if series.days else None,
            regime=regimes[-1] if regimes else None,
            regime_span=periods[-1] if periods else None,
            regime_periods=periods,
            anomalies=_merged(by_zscore, by_forest, returns_by_day),
            comparison=DetectorComparison(
                tested_sessions=len(detection.tested_rows),
                first_tested_day=(
                    dataset.days[detection.tested_rows[0]] if detection.tested_rows else None
                ),
                zscore_anomalies=len(by_zscore),
                forest_anomalies=len(by_forest),
                common_anomalies=len(by_zscore.keys() & by_forest.keys()),
            ),
            sources=series.used_sources(),
            has_synthetic_days=series.has_synthetic_days,
            computed_at=now,
        )
