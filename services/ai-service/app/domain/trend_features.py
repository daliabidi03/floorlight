"""Variables et cible de la prédiction de tendance (IA-PRD-01, ADR-028 D4, F-AI-01).

Chaque variable du jour t n'utilise que les clôtures et volumes jusqu'à t compris : aucune ne lit
l'avenir (test dédié). La cible du jour t est le rendement logarithmique des `horizon` séances
suivantes, connue seulement à t + horizon.
"""

import math
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt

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

FloatArray = npt.NDArray[np.float64]


@dataclass(frozen=True)
class TrendDataset:
    """Une ligne par jour à partir de `WARM_UP` : ses variables, et sa cible si elle est connue.

    `targets[i]` vaut NaN pour les `horizon` derniers jours (l'avenir n'est pas encore connu).
    `daily_returns[i]` : le rendement logarithmique du jour de la ligne i (variable de l'ARIMA).
    """

    days: list[str]
    features: FloatArray
    targets: FloatArray
    daily_returns: FloatArray

    def labelled_rows(self) -> npt.NDArray[np.int64]:
        return np.flatnonzero(~np.isnan(self.targets))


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
    )
