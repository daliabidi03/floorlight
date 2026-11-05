"""Variables et cible de la prédiction de tendance (IA-PRD-01, ADR-028 D4, F-AI-01).

Chaque variable du jour t n'utilise que les clôtures et volumes jusqu'à t compris : aucune ne lit
l'avenir (test dédié). La cible du jour t est le rendement logarithmique des `horizon` séances
suivantes, connue seulement à t + horizon.
"""

import math
from dataclasses import dataclass, replace
from datetime import date

import numpy as np
import numpy.typing as npt

from app.domain.sentiment import DailySentiment, sentiment_before

HORIZON_SESSIONS = 5
RSI_PERIOD = 14
SHORT_WINDOW = 20
LONG_WINDOW = 50
# Le premier jour qui a toutes ses variables : 50 séances d'historique
WARM_UP = LONG_WINDOW

FEATURE_NAMES = (
    "rendement_1j",
    "rendement_5j",
    "rendement_20j",
    "volatilite_20j",
    "rsi_14",
    "ecart_moyenne_20j",
    "ecart_moyenne_50j",
    "volume_relatif_20j",
)

# Lues par le seul XGBoost avec sentiment : les autres gardent leurs huit variables (F-AI-13)
# Un titre isolé ne dit pas l'humeur de tout le marché : cinq titres au moins sur la semaine
MIN_MARKET_ARTICLES = 5
SENTIMENT_FEATURE_NAMES = ("sentiment_actif_7j", "sentiment_marche_7j")
ALL_FEATURE_NAMES = (*FEATURE_NAMES, *SENTIMENT_FEATURE_NAMES)

FloatArray = npt.NDArray[np.float64]


@dataclass(frozen=True)
class TrendDataset:
    """Une ligne par jour à partir de `WARM_UP` : ses variables, et sa cible si elle est connue.

    `targets[i]` vaut NaN pour les `horizon` derniers jours (l'avenir n'est pas encore connu).
    `daily_returns[i]` : le rendement logarithmique du jour de la ligne i (variable de l'ARIMA).
    `sentiments[i]` : le sentiment de l'actif et du marché avant ce jour, 0 sans titre (F-AI-13).
    """

    days: list[str]
    features: FloatArray
    targets: FloatArray
    daily_returns: FloatArray
    sentiments: FloatArray

    def labelled_rows(self) -> npt.NDArray[np.int64]:
        return np.flatnonzero(~np.isnan(self.targets))

    def all_features(self) -> FloatArray:
        """Les huit variables, puis les deux du sentiment : l'ordre de `ALL_FEATURE_NAMES`."""
        return np.column_stack([self.features, self.sentiments])


def _log_return(closes: FloatArray, today: int, sessions: int) -> float:
    return math.log(closes[today] / closes[today - sessions])


def _rsi(closes: FloatArray, today: int) -> float:
    """RSI simplifié sur 14 séances : moyennes arithmétiques des hausses et des baisses."""
    changes = np.diff(closes[today - RSI_PERIOD : today + 1])
    gains = changes[changes > 0].sum() / RSI_PERIOD
    losses = -changes[changes < 0].sum() / RSI_PERIOD
    if losses == 0:
        return 100.0
    return 100.0 - 100.0 / (1.0 + gains / losses)


def features_of_day(closes: FloatArray, volumes: FloatArray, today: int) -> list[float]:
    """Les variables du jour `today`, calculées sur les seules séances 0 à `today`."""
    window = np.diff(np.log(closes[today - SHORT_WINDOW : today + 1]))
    recent_volumes = volumes[today - SHORT_WINDOW + 1 : today + 1]
    mean_volume = float(recent_volumes.mean())
    return [
        _log_return(closes, today, 1),
        _log_return(closes, today, 5),
        _log_return(closes, today, SHORT_WINDOW),
        float(window.std(ddof=1)),
        _rsi(closes, today),
        float(closes[today] / closes[today - SHORT_WINDOW + 1 : today + 1].mean() - 1),
        float(closes[today] / closes[today - LONG_WINDOW + 1 : today + 1].mean() - 1),
        # Sans volume publié (devises), la variable reste neutre
        float(volumes[today] / mean_volume) if mean_volume > 0 else 1.0,
    ]


def build_dataset(
    days: list[str], closes: list[float], volumes: list[float], horizon: int = HORIZON_SESSIONS
) -> TrendDataset:
    if len(days) != len(closes) or len(closes) != len(volumes):
        raise ValueError("Jours, clôtures et volumes doivent avoir la même longueur")
    if min(closes, default=0.0) <= 0:
        raise ValueError("Clôtures positives attendues")
    prices = np.asarray(closes, dtype=np.float64)
    volume = np.asarray(volumes, dtype=np.float64)
    rows = range(WARM_UP, len(prices))
    features = np.asarray(
        [features_of_day(prices, volume, today) for today in rows], dtype=np.float64
    )
    targets = np.asarray(
        [
            math.log(prices[today + horizon] / prices[today])
            if today + horizon < len(prices)
            else math.nan
            for today in rows
        ],
        dtype=np.float64,
    )
    returns = np.asarray([_log_return(prices, today, 1) for today in rows], dtype=np.float64)
    return TrendDataset(
        days=[days[today] for today in rows],
        features=features.reshape(len(rows), len(FEATURE_NAMES)),
        targets=targets,
        daily_returns=returns,
        sentiments=np.zeros((len(rows), len(SENTIMENT_FEATURE_NAMES)), dtype=np.float64),
    )


def with_sentiment(
    dataset: TrendDataset,
    instrument_days: list[DailySentiment],
    market_days: list[DailySentiment],
) -> TrendDataset:
    """Le sentiment connu avant chaque séance : celui de l'actif, puis celui de tout le marché."""
    sessions = [date.fromisoformat(day) for day in dataset.days]
    sentiments = [
        [
            sentiment_before(instrument_days, session),
            sentiment_before(market_days, session, MIN_MARKET_ARTICLES),
        ]
        for session in sessions
    ]
    return replace(dataset, sentiments=np.asarray(sentiments, dtype=np.float64))
