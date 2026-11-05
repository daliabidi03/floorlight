"""Variables et cibles du score des actifs (IA-PRD-04, ADR-028 D9, F-AI-09).

Un seul modèle pour tous les instruments : il apprend sur un panier ce qui annonce, en général, une
forte volatilité ou un bon rendement, puis note n'importe quel instrument. Les variables du jour t
sont celles de la tendance (F-AI-01) ; les cibles, connues seulement à t + 20, sont la volatilité
annualisée et le rendement logarithmique des 20 séances suivantes.
"""

import math
from dataclasses import dataclass

import numpy as np
import numpy.typing as npt

from app.domain.trend_features import FEATURE_NAMES, build_dataset

FloatArray = npt.NDArray[np.float64]

HORIZON_SESSIONS = 20
TRADING_DAYS_PER_YEAR = 252
VOLATILITY_COLUMN = FEATURE_NAMES.index("volatilite_20j")
# Le panier d'apprentissage : les quatre classes d'actifs, sur plusieurs places
SCORE_BASKET = (
    "AAPL",
    "MSFT",
    "JPM",
    "KO",
    "JNJ",
    "XOM",
    "CAT",
    "IBM",
    "AIR",
    "BNP",
    "MC",
    "SAN",
    "TTE",
    "EURUSD",
    "GBPUSD",
    "USDJPY",
    "USDCHF",
    "GC",
    "SI",
    "HG",
    "CL",
    "BZ",
    "NG",
)


@dataclass(frozen=True)
class AssetPanel:
    """Une ligne par instrument et par jour ; une cible vaut NaN tant qu'elle n'est pas connue."""

    symbols: list[str]
    days: list[str]
    features: FloatArray
    future_returns: FloatArray
    future_volatilities: FloatArray

    def labelled_rows(self) -> npt.NDArray[np.int64]:
        return np.flatnonzero(~np.isnan(self.future_returns))

    def current_volatilities(self) -> FloatArray:
        """La référence du risque : la volatilité annualisée d'aujourd'hui, supposée durer."""
        column = self.features[:, VOLATILITY_COLUMN]
        return np.asarray(column * math.sqrt(TRADING_DAYS_PER_YEAR), dtype=np.float64)


def annualized_future_volatility(closes: FloatArray, today: int, horizon: int) -> float:
    """Volatilité annualisée des `horizon` séances qui suivent `today` ; NaN si elles manquent."""
    if today + horizon >= len(closes):
        return math.nan
    returns = np.diff(np.log(closes[today : today + horizon + 1]))
    return float(returns.std(ddof=1)) * math.sqrt(TRADING_DAYS_PER_YEAR)


def asset_rows(
    symbol: str,
    days: list[str],
    closes: list[float],
    volumes: list[float],
    horizon: int = HORIZON_SESSIONS,
) -> AssetPanel:
    dataset = build_dataset(days, closes, volumes, horizon)
    prices = np.asarray(closes, dtype=np.float64)
    first_row = len(days) - len(dataset.days)
    volatilities = [
        annualized_future_volatility(prices, first_row + row, horizon)
        for row in range(len(dataset.days))
    ]
    return AssetPanel(
        symbols=[symbol] * len(dataset.days),
        days=dataset.days,
        features=dataset.features,
        future_returns=dataset.targets,
        future_volatilities=np.asarray(volatilities, dtype=np.float64),
    )


def merged_panel(panels: list[AssetPanel]) -> AssetPanel:
    return AssetPanel(
        symbols=[symbol for panel in panels for symbol in panel.symbols],
        days=[day for panel in panels for day in panel.days],
        features=np.concatenate([panel.features for panel in panels]),
        future_returns=np.concatenate([panel.future_returns for panel in panels]),
        future_volatilities=np.concatenate([panel.future_volatilities for panel in panels]),
    )
