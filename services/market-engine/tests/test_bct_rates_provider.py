"""Fournisseur de la Banque centrale de Tunisie (USD/TND, EUR/TND), avec un faux serveur.

La page de test est une vraie réponse de la BCT (journée du 15/01/2025), enregistrée telle quelle.
"""

from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

import httpx2
import pytest

from app.services.bct_rates_provider import BCT_ENCODING, BctRatesProvider, parse_bct_rates
from app.services.market_data_provider import ProviderQuotaError, ProviderUnavailableError

PAGE_OF_15 = (Path(__file__).parent / "fixtures" / "bct" / "cours-2025-01-15.html").read_bytes()
# La veille, pour la clôture précédente : même page, autre journée, autre cours du dollar
PAGE_OF_14 = (
    PAGE_OF_15.decode(BCT_ENCODING)
    .replace("15/01/2025", "14/01/2025")
    .replace(" 3,2135", " 3,2000")
    .encode(BCT_ENCODING)
)
# Jeudi 16/01/2025 10:00 à Tunis (UTC+1) : la BCT n'a pas encore publié la journée du 16
NOW = datetime(2025, 1, 16, 9, tzinfo=UTC)


def bct_answering(pages: dict[str, bytes], requests: list[str] | None = None) -> BctRatesProvider:
    """La BCT renvoie la dernière journée publiée à la date demandée ou avant."""

    def handler(request: httpx2.Request) -> httpx2.Response:
        day = request.url.params["input"]
        if requests is not None:
            requests.append(day)
        published = [published_day for published_day in pages if published_day <= day]
        if not published:
            return httpx2.Response(200, content=b"<html>aucun cours</html>")
        return httpx2.Response(200, content=pages[max(published)])

    client = httpx2.Client(transport=httpx2.MockTransport(handler))
    return BctRatesProvider(client, lambda: NOW)


def bct_failing_with(status: int, body: bytes = b"") -> BctRatesProvider:
    def handler(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(status, content=body)

    return BctRatesProvider(httpx2.Client(transport=httpx2.MockTransport(handler)), lambda: NOW)


def test_the_page_gives_its_day_and_one_rate_per_unit_of_each_currency() -> None:
    rates = parse_bct_rates(PAGE_OF_15.decode(BCT_ENCODING))

    assert rates.day.isoformat() == "2025-01-15"
    assert rates.rates["USD"] == Decimal("3.2135")
    assert rates.rates["EUR"] == Decimal("3.3145")
    # Le yen est coté pour 1 000 : 20,5288 dinars pour 1 000 yens = 0,0205288 dinar par yen
    assert rates.rates["JPY"] == Decimal("0.0205288")


def test_the_latest_official_rate_and_the_one_before_make_the_quote() -> None:
    requests: list[str] = []
    provider = bct_answering({"2025-01-14": PAGE_OF_14, "2025-01-15": PAGE_OF_15}, requests)

    quote = provider.latest_quote("USD")

    assert (quote.price, quote.previous_close) == (Decimal("3.2135"), Decimal("3.2000"))
    # Un cours officiel ne bouge pas dans la journée
    assert quote.open == quote.high == quote.low == quote.price
    assert quote.volume == 0
    # Daté du début de sa journée à Tunis : 15/01/2025 00:00 (UTC+1) = 14/01 23:00 UTC
    assert quote.quoted_at == datetime(2025, 1, 14, 23, tzinfo=UTC)
    assert requests == ["2025-01-16", "2025-01-14"]


def test_the_pages_are_kept_ten_minutes_the_bct_is_not_asked_again() -> None:
    requests: list[str] = []
    provider = bct_answering({"2025-01-14": PAGE_OF_14, "2025-01-15": PAGE_OF_15}, requests)

    provider.latest_quote("USD")
    provider.latest_quote("EUR")

    assert len(requests) == 2


def test_too_many_requests_is_a_quota_error() -> None:
    with pytest.raises(ProviderQuotaError, match="429"):
        bct_failing_with(429).latest_quote("USD")


@pytest.mark.parametrize(
    ("status", "body"),
    [
        (503, b"Service Unavailable"),
        (200, b"<html><body>Page en maintenance</body></html>"),
        (200, "Journée du 15/01/2025, aucun tableau".encode(BCT_ENCODING)),
    ],
    ids=["serveur en panne", "page sans journée", "journée sans cours"],
)
def test_an_outage_or_an_unexpected_page_makes_the_provider_unavailable(
    status: int, body: bytes
) -> None:
    with pytest.raises(ProviderUnavailableError, match="BCT"):
        bct_failing_with(status, body).latest_quote("USD")


def test_a_network_failure_makes_the_provider_unavailable() -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("réseau coupé", request=request)

    provider = BctRatesProvider(httpx2.Client(transport=httpx2.MockTransport(handler)), lambda: NOW)

    with pytest.raises(ProviderUnavailableError, match="ConnectError"):
        provider.latest_quote("USD")


def test_a_currency_the_bct_does_not_quote_is_refused() -> None:
    provider = bct_answering({"2025-01-14": PAGE_OF_14, "2025-01-15": PAGE_OF_15})

    with pytest.raises(ProviderUnavailableError, match="absente"):
        provider.latest_quote("BRL")
