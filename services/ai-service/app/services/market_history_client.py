"""Séries d'entraînement lues chez market-engine (ADR-028 D3), avec le jeton de service.

`GET /internal/v1/history/daily-closes/{symbol}` : les mêmes journées que le graphique D1, chacune
avec sa source et sa nature (observée ou produite par un modèle).
"""

import httpx2

from app.domain.training_data import (
    DailySeries,
    DataSourceInfo,
    SeriesNotFoundError,
    TrainingDataSource,
    TrainingDataUnavailableError,
)
from app.services.errors import NotFoundError, UnavailableError

TIMEOUT_SECONDS = 10.0
HISTORY_PATH = "/internal/v1/history/daily-closes/{symbol}"
NOT_FOUND = 404


class MarketHistoryClient:
    def __init__(self, client: httpx2.Client, token: str | None) -> None:
        self.client = client
        self.token = token

    def daily_series(self, symbol: str, sessions: int) -> DailySeries:
        headers = {} if self.token is None else {"Authorization": f"Bearer {self.token}"}
        try:
            response = self.client.get(
                HISTORY_PATH.format(symbol=symbol), params={"sessions": sessions}, headers=headers
            )
        except httpx2.HTTPError as error:
            raise TrainingDataUnavailableError(type(error).__name__) from error
        if response.status_code == NOT_FOUND:
            raise SeriesNotFoundError(symbol)
        if not response.is_success:
            raise TrainingDataUnavailableError(f"HTTP {response.status_code}")
        body = response.json()
        days = body["days"]
        return DailySeries(
            symbol=body["symbol"],
            asset_class=body["assetClass"],
            currency=body["currency"],
            days=[day["day"] for day in days],
            closes=[float(day["close"]) for day in days],
            volumes=[float(day["volume"]) for day in days],
            sources=[day["source"] for day in days],
            observed=[bool(day["isObserved"]) for day in days],
            source_infos=[
                DataSourceInfo(
                    code=source["code"],
                    name=source["name"],
                    url=source["url"],
                    licence=source["licence"],
                    retrieved_at=source["retrievedAt"],
                )
                for source in body["sources"]
            ],
        )


def create_market_history(base_url: str, token: str | None) -> MarketHistoryClient:
    return MarketHistoryClient(httpx2.Client(base_url=base_url, timeout=TIMEOUT_SECONDS), token)


def read_series(history: TrainingDataSource, symbol: str, sessions: int) -> DailySeries:
    """La série, ou une erreur expliquée à l'utilisateur (404, 503) si la source ne la donne pas."""
    try:
        return history.daily_series(symbol, sessions)
    except SeriesNotFoundError as error:
        raise NotFoundError(
            "INSTRUMENT_NOT_FOUND", f"L'instrument {symbol} n'existe pas ou n'est plus actif."
        ) from error
    except TrainingDataUnavailableError as error:
        raise UnavailableError(
            "HISTORY_UNAVAILABLE", "L'historique des prix est indisponible : réessayez plus tard."
        ) from error
