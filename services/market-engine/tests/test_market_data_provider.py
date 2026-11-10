"""Fournisseur Yahoo Finance du mode Réel différé, avec un faux serveur (aucun accès au réseau)."""

import json
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

import httpx2
import pytest

from app.services.market_data_provider import (
    ProviderQuotaError,
    ProviderSymbolNotFoundError,
    ProviderUnavailableError,
    YahooChartProvider,
    YahooSparkProvider,
    parse_yahoo_quote,
    parse_yahoo_spark,
)

FIXTURES = Path(__file__).parent / "fixtures" / "provider"


def read(name: str) -> dict[str, object]:
    document: dict[str, object] = json.loads((FIXTURES / name).read_text())
    return document


def provider_answering(status: int, body: bytes = b"{}") -> YahooChartProvider:
    def handler(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(status, content=body)

    return YahooChartProvider(httpx2.Client(transport=httpx2.MockTransport(handler)))


def test_a_closed_equity_gives_its_last_price_and_its_session() -> None:
    # Coca-Cola, réponse du 28/10/2026 : clôture du 27/10 à 20:00:02 UTC
    quote = parse_yahoo_quote(read("yahoo-KO.json"))

    assert quote.price == Decimal("91.18")
    assert quote.previous_close == Decimal("92.7")
    assert quote.quoted_at == datetime(2026, 10, 27, 20, 0, 2, tzinfo=UTC)
    assert quote.low <= quote.price <= quote.high
    assert quote.volume > 0


def test_an_evening_cme_session_opens_with_the_last_bar() -> None:
    # Pétrole WTI : deux barres (la journée du 27/10, puis la séance du soir rouverte)
    quote = parse_yahoo_quote(read("yahoo-CL.json"))

    assert quote.open == Decimal("100.16999816894531")
    assert quote.low <= quote.open


def test_a_currency_pair_has_no_volume() -> None:
    quote = parse_yahoo_quote(read("yahoo-EURUSD.json"))

    assert quote.price == Decimal("1.1126")
    assert quote.volume == 0


def test_an_incomplete_answer_is_refused() -> None:
    with pytest.raises(ValueError, match="incomplète"):
        parse_yahoo_quote({"chart": {"result": [{"meta": {}}]}})


def test_the_provider_reads_the_daily_chart_of_the_ticker() -> None:
    requests: list[httpx2.Request] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        requests.append(request)
        return httpx2.Response(200, content=(FIXTURES / "yahoo-KO.json").read_bytes())

    provider = YahooChartProvider(httpx2.Client(transport=httpx2.MockTransport(handler)))

    assert provider.latest_quote("KO").price == Decimal("91.18")
    assert requests[0].url.path == "/v8/finance/chart/KO"
    assert requests[0].url.params["interval"] == "1d"


def test_too_many_requests_is_a_quota_error() -> None:
    with pytest.raises(ProviderQuotaError, match="429"):
        provider_answering(429).latest_quote("KO")


@pytest.mark.parametrize(
    ("status", "body"),
    [
        # Symbole inconnu : réponse réelle de Yahoo
        (404, b'{"chart":{"result":null,"error":{"code":"Not Found"}}}'),
        (503, b"indisponible"),
        (200, b'{"chart":{"result":null}}'),
    ],
    ids=["symbole inconnu", "serveur en panne", "réponse vide"],
)
def test_other_failures_make_the_provider_unavailable(status: int, body: bytes) -> None:
    with pytest.raises(ProviderUnavailableError):
        provider_answering(status, body).latest_quote("ZZZ")


def test_an_unknown_symbol_concerns_the_instrument_alone() -> None:
    # Réponse réelle de Yahoo pour un symbole qu'il ne connaît pas (EXT-59)
    body = b'{"chart":{"result":null,"error":{"code":"Not Found"}}}'

    with pytest.raises(ProviderSymbolNotFoundError, match="404"):
        provider_answering(404, body).latest_quote("ZZZ")


def test_a_network_failure_makes_the_provider_unavailable() -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("réseau coupé", request=request)

    provider = YahooChartProvider(httpx2.Client(transport=httpx2.MockTransport(handler)))

    with pytest.raises(ProviderUnavailableError, match="ConnectError"):
        provider.latest_quote("KO")


SPARK = {
    "KO": {
        "symbol": "KO",
        "timestamp": [1793280600, 1793280900, 1793281200],
        "close": [92.8, None, 92.42],
        "chartPreviousClose": 91.73,
        "previousClose": 91.73,
    },
    "MC.PA": {"symbol": "MC.PA", "timestamp": [], "close": [], "chartPreviousClose": 383.85},
}


def test_a_spark_answer_gives_one_quote_per_symbol_with_a_price_today() -> None:
    quotes = parse_yahoo_spark(SPARK)

    assert list(quotes) == ["KO"]
    quote = quotes["KO"]
    # Dernier cours non vide, son heure ; ouverture, plus haut et plus bas des cours de 5 min
    assert quote.price == Decimal("92.42")
    assert quote.quoted_at == datetime.fromtimestamp(1793281200, tz=UTC)
    assert (quote.open, quote.high, quote.low) == (
        Decimal("92.8"),
        Decimal("92.8"),
        Decimal("92.42"),
    )
    assert quote.previous_close == Decimal("91.73")
    assert quote.volume == 0


def test_spark_asks_twenty_symbols_at_most_and_reports_the_quota() -> None:
    requested: list[str] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        requested.append(str(request.url))
        return httpx2.Response(429)

    provider = YahooSparkProvider(httpx2.Client(transport=httpx2.MockTransport(handler)))

    with pytest.raises(ValueError, match="20"):
        provider.latest_quotes([f"S{index}" for index in range(21)])
    with pytest.raises(ProviderQuotaError):
        provider.latest_quotes(["KO", "MC.PA"])
    assert "symbols=KO%2CMC.PA" in requested[0]
