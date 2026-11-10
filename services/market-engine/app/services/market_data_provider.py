"""Fournisseur de cotations réelles différées (mode Réel différé, ADR-007 D17).

Le moteur ne connaît que l'interface `MarketDataProvider` : un autre fournisseur gratuit peut
remplacer Yahoo Finance sans toucher au fil des prix. Les erreurs sont de deux sortes, qui
décident du repli sur le mode Simulé (`provider_health.py`) : quota atteint, ou source
indisponible.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any, Protocol

import httpx2

YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
# Plusieurs instruments en une question (20 au plus, limite de Yahoo), cours de 5 minutes du jour
YAHOO_SPARK_URL = "https://query1.finance.yahoo.com/v8/finance/spark"
SPARK_MAX_SYMBOLS = 20
TOO_MANY_REQUESTS = 429


@dataclass(frozen=True, slots=True)
class ProviderQuote:
    """Dernière cotation d'un instrument chez le fournisseur, avec sa séance."""

    price: Decimal
    previous_close: Decimal
    open: Decimal
    high: Decimal
    low: Decimal
    volume: int
    quoted_at: datetime

    def scaled(self, factor: Decimal) -> ProviderQuote:
        """Les prix multipliés par `factor` : 0,01 pour passer de cents américains à dollars."""
        if factor == 1:
            return self
        return replace(
            self,
            price=self.price * factor,
            previous_close=self.previous_close * factor,
            open=self.open * factor,
            high=self.high * factor,
            low=self.low * factor,
        )


class ProviderUnavailableError(Exception):
    """Le fournisseur ne répond pas, ou pas lisiblement."""


class ProviderSymbolNotFoundError(ProviderUnavailableError):
    """Le fournisseur répond, mais ne connaît pas ce symbole (HTTP 404) : l'instrument seul est
    concerné, jamais le fournisseur entier (EXT-59)."""


class ProviderQuotaError(ProviderUnavailableError):
    """Le fournisseur refuse : trop de requêtes (HTTP 429)."""


class MarketDataProvider(Protocol):
    def latest_quote(self, ticker: str) -> ProviderQuote: ...


class BatchMarketDataProvider(Protocol):
    """Plusieurs instruments en une question (Yahoo : 20 au plus)."""

    def latest_quotes(self, tickers: Sequence[str]) -> dict[str, ProviderQuote]: ...


class YahooChartProvider:
    """Graphique journalier de Yahoo Finance (sans clé) : sa partie « meta » donne le dernier
    cours, son heure, la clôture de la veille et la séance du jour."""

    def __init__(self, client: httpx2.Client) -> None:
        self.client = client

    def latest_quote(self, ticker: str) -> ProviderQuote:
        try:
            response = self.client.get(
                YAHOO_CHART_URL.format(ticker=ticker), params={"interval": "1d", "range": "1d"}
            )
        except httpx2.HTTPError as error:
            raise ProviderUnavailableError(f"{ticker} : {type(error).__name__}") from error
        if response.status_code == TOO_MANY_REQUESTS:
            raise ProviderQuotaError(f"{ticker} : quota atteint (HTTP 429)")
        if response.status_code == httpx2.codes.NOT_FOUND:
            raise ProviderSymbolNotFoundError(f"{ticker} : symbole inconnu (HTTP 404)")
        if response.status_code != httpx2.codes.OK:
            raise ProviderUnavailableError(f"{ticker} : HTTP {response.status_code}")
        try:
            return parse_yahoo_quote(response.json())
        except ValueError as error:
            raise ProviderUnavailableError(f"{ticker} : {error}") from error


def parse_yahoo_quote(document: Mapping[str, Any]) -> ProviderQuote:
    """Cotation lue dans la réponse ; ValueError si un chiffre manque."""
    try:
        result = document["chart"]["result"][0]
        meta = result["meta"]
        price = _decimal(meta["regularMarketPrice"])
        previous_close = _decimal(meta.get("chartPreviousClose") or meta["previousClose"])
        opens = [value for value in result["indicators"]["quote"][0].get("open", []) if value]
        quoted_at = datetime.fromtimestamp(int(meta["regularMarketTime"]), tz=UTC)
    except (KeyError, IndexError, TypeError) as error:
        raise ValueError(f"réponse incomplète ({error})") from error
    opening = _decimal(opens[-1]) if opens else price
    high = _decimal(meta.get("regularMarketDayHigh") or price)
    low = _decimal(meta.get("regularMarketDayLow") or price)
    return ProviderQuote(
        price=price,
        previous_close=previous_close,
        open=opening,
        # Arrondis par le fournisseur, les extrêmes encadrent toujours le cours et l'ouverture
        high=max(high, price, opening),
        low=min(low, price, opening),
        volume=int(meta.get("regularMarketVolume") or 0),
        quoted_at=quoted_at,
    )


class YahooSparkProvider:
    """Cours de 5 minutes du jour, pour 20 instruments à la fois (ADR-016 D10).

    Plus haut et plus bas du jour : ceux des cours de 5 minutes, à peine en dessous des vrais
    extrêmes ; volume : non fourni (0). Un instrument regardé reçoit la question détaillée
    (`YahooChartProvider`) qui, elle, les donne.
    """

    def __init__(self, client: httpx2.Client) -> None:
        self.client = client

    def latest_quotes(self, tickers: Sequence[str]) -> dict[str, ProviderQuote]:
        if not 1 <= len(tickers) <= SPARK_MAX_SYMBOLS:
            raise ValueError(f"entre 1 et {SPARK_MAX_SYMBOLS} symboles par question")
        try:
            response = self.client.get(
                YAHOO_SPARK_URL,
                params={"symbols": ",".join(tickers), "range": "1d", "interval": "5m"},
            )
        except httpx2.HTTPError as error:
            raise ProviderUnavailableError(f"paquet : {type(error).__name__}") from error
        if response.status_code == TOO_MANY_REQUESTS:
            raise ProviderQuotaError("paquet : quota atteint (HTTP 429)")
        if response.status_code != httpx2.codes.OK:
            raise ProviderUnavailableError(f"paquet : HTTP {response.status_code}")
        return parse_yahoo_spark(response.json())


def parse_yahoo_spark(document: Mapping[str, Any]) -> dict[str, ProviderQuote]:
    """Cotation de chaque symbole de la réponse ; un symbole sans cours du jour est omis."""
    quotes: dict[str, ProviderQuote] = {}
    for ticker, series in document.items():
        if not isinstance(series, Mapping):
            continue
        points = [
            (int(stamp), _decimal(close))
            for stamp, close in zip(
                series.get("timestamp") or [], series.get("close") or [], strict=False
            )
            if close is not None
        ]
        previous = series.get("chartPreviousClose") or series.get("previousClose")
        if not points or previous is None:
            continue
        prices = [price for _, price in points]
        quotes[ticker] = ProviderQuote(
            price=prices[-1],
            previous_close=_decimal(previous),
            open=prices[0],
            high=max(prices),
            low=min(prices),
            volume=0,
            quoted_at=datetime.fromtimestamp(points[-1][0], tz=UTC),
        )
    return quotes


def _decimal(value: object) -> Decimal:
    """Nombre JSON (flottant) → Decimal, par sa forme décimale courte : 91.18 et non 91.17999…"""
    if value is None or isinstance(value, bool):
        raise ValueError("chiffre absent")
    return Decimal(repr(float(str(value))))
