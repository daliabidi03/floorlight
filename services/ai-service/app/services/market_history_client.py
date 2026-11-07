"""Séries d'entraînement lues chez market-engine (ADR-028 D3), avec le jeton de service.

`GET /internal/v1/history/daily-closes/{symbol}` : les mêmes journées que le graphique D1, chacune
avec sa source et sa nature (observée ou produite par un modèle).
"""

from datetime import date, datetime
from typing import Any
from uuid import UUID

import httpx2

from app.domain.ai_datasets import DatasetSource
from app.domain.scenario_duel import DuelContext, DuelRefusedError, DuelRunNotFoundError
from app.domain.training_data import (
    DailySeries,
    DataSourceInfo,
    NewsTitle,
    SeriesNotFoundError,
    TrainingDataSource,
    TrainingDataUnavailableError,
)
from app.services.errors import NotFoundError, UnavailableError

TIMEOUT_SECONDS = 10.0
HISTORY_PATH = "/internal/v1/history/daily-closes/{symbol}"
COVERAGE_PATH = "/internal/v1/history/coverage"
NEWS_PATH = "/internal/v1/news/articles"
SYNTHETIC_SOURCE_CODE = "SYNTHETIC"
NOT_FOUND = 404
UNPROCESSABLE = 422
DUEL_PATH = "/internal/v1/scenario-runs/{run_id}/duel"


class MarketHistoryClient:
    def __init__(self, client: httpx2.Client, token: str | None) -> None:
        self.client = client
        self.token = token

    def duel_context(self, owner_id: UUID, run_id: UUID) -> DuelContext:
        """Une partie finie (EXT-02). Un refus de market-engine garde sa raison, pour l'écran."""
        headers = {} if self.token is None else {"Authorization": f"Bearer {self.token}"}
        try:
            response = self.client.get(
                DUEL_PATH.format(run_id=run_id), params={"ownerId": str(owner_id)}, headers=headers
            )
        except httpx2.HTTPError as error:
            raise TrainingDataUnavailableError(type(error).__name__) from error
        if response.status_code == NOT_FOUND:
            raise DuelRunNotFoundError(str(run_id))
        if response.status_code == UNPROCESSABLE:
            raise DuelRefusedError(str(response.json().get("detail")))
        if not response.is_success:
            raise TrainingDataUnavailableError(f"HTTP {response.status_code}")
        body = response.json()
        return DuelContext(
            code=body["code"],
            title=body["title"],
            capital=float(body["capital"]),
            currency=body["currency"],
            first_day=body["firstDay"],
            last_day=body["lastDay"],
            symbol=body["symbol"],
            player_value=float(body["playerValue"]),
            player_return=float(body["playerReturn"]),
            reference_value=float(body["referenceValue"]),
            reference_return=float(body["referenceReturn"]),
        )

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

    def coverage(self) -> list[DatasetSource]:
        """Ce que couvre l'historique, source par source (ADM-04)."""
        headers = {} if self.token is None else {"Authorization": f"Bearer {self.token}"}
        try:
            response = self.client.get(COVERAGE_PATH, headers=headers)
        except httpx2.HTTPError as error:
            raise TrainingDataUnavailableError(type(error).__name__) from error
        if not response.is_success:
            raise TrainingDataUnavailableError(f"HTTP {response.status_code}")
        return [_coverage_line(line) for line in response.json()]


class NewsArticlesClient:
    """Les titres d'actualité à analyser (IA-SNT-01), lus chez market-engine."""

    def __init__(self, client: httpx2.Client, token: str | None) -> None:
        self.client = client
        self.token = token

    def articles_after(self, after_id: int, limit: int) -> list[NewsTitle]:
        headers = {} if self.token is None else {"Authorization": f"Bearer {self.token}"}
        try:
            response = self.client.get(
                NEWS_PATH, params={"afterId": after_id, "limit": limit}, headers=headers
            )
        except httpx2.HTTPError as error:
            raise TrainingDataUnavailableError(type(error).__name__) from error
        if not response.is_success:
            raise TrainingDataUnavailableError(f"HTTP {response.status_code}")
        return [
            NewsTitle(
                id=item["id"],
                title=item["title"],
                link=item["link"],
                publisher=item["publisher"],
                published_at=datetime.fromisoformat(item["publishedAt"]),
                language=item["language"],
                symbols=tuple(item["symbols"]),
            )
            for item in response.json()
        ]


def _coverage_line(line: dict[str, Any]) -> DatasetSource:
    source = line["source"]
    retrieved_at = source["retrievedAt"]
    return DatasetSource(
        name=source["name"],
        url=source["url"],
        licence=source["licence"],
        retrieved_at=None if retrieved_at is None else datetime.fromisoformat(retrieved_at),
        rows=line["sessions"],
        first_day=date.fromisoformat(line["firstDay"]),
        last_day=date.fromisoformat(line["lastDay"]),
        is_synthetic=source["code"] == SYNTHETIC_SOURCE_CODE,
    )


def create_market_history(base_url: str, token: str | None) -> MarketHistoryClient:
    return MarketHistoryClient(httpx2.Client(base_url=base_url, timeout=TIMEOUT_SECONDS), token)


def create_news_titles(base_url: str, token: str | None) -> NewsArticlesClient:
    return NewsArticlesClient(httpx2.Client(base_url=base_url, timeout=TIMEOUT_SECONDS), token)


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
