"""Liens officiels des instruments (étape 3e, ADR-014 D7) : couverture du catalogue et
vérification des adresses, sur un faux réseau."""

import socket
from datetime import UTC, datetime
from decimal import Decimal
from urllib.parse import urlsplit

import httpx2
import pytest

from app.domain.instrument import AssetClass, Instrument
from app.services.link_checker import (
    NETWORK_WITNESSES,
    LinkChecker,
    LinkOutcome,
    NetworkUnavailableError,
    classify,
)
from app.services.official_links import (
    CURVE_HISTORY_PAGES,
    HISTORY_PAGES,
    LinkKind,
    all_links,
    history_page_for,
    link_note_for,
    links_for,
    secure_website,
)

NOW = datetime(2026, 10, 29, 16, tzinfo=UTC)


def instrument(symbol: str, asset_class: AssetClass, market: str, **attributes: str) -> Instrument:
    return Instrument(
        symbol=symbol,
        name=symbol,
        asset_class=asset_class,
        market_code=market,
        currency="USD",
        tick_size=Decimal("0.01"),
        lot_size=Decimal(1),
        description="",
        attributes=dict(attributes),
    )


class TestLinks:
    def test_a_share_links_its_investor_relations_then_its_exchange(self) -> None:
        links = links_for(instrument("KO", AssetClass.EQUITY, "NYSE"))

        assert [(link.kind, link.url) for link in links] == [
            (LinkKind.ISSUER, "https://investors.coca-colacompany.com/"),
            (LinkKind.MARKET, "https://www.nyse.com/"),
        ]

    def test_a_currency_pair_links_the_central_banks_of_its_two_currencies(self) -> None:
        pair = instrument(
            "USDTND", AssetClass.FOREX, "FOREX", baseCurrency="USD", quoteCurrency="TND"
        )

        assert [link.label for link in links_for(pair)] == [
            "Réserve fédérale (États-Unis)",
            "Banque centrale de Tunisie",
        ]

    def test_every_address_is_https_and_listed_once(self) -> None:
        urls = [link.url for link in all_links()]

        assert all(url.startswith("https://") for url in urls)
        assert len(urls) == len(set(urls))

    def test_a_tunisian_treasury_bond_has_two_links_and_says_why_its_treasury_is_missing(
        self,
    ) -> None:
        bond = instrument("TN-2033", AssetClass.BOND, "BONDS_TND", issuerCountry="TN")

        links = links_for(bond)

        assert [link.kind for link in links] == [LinkKind.CENTRAL_BANK, LinkKind.MARKET]
        assert "certificat" in (link_note_for(bond, links) or "")

    def test_a_company_without_website_falls_back_on_its_place_and_says_so(self) -> None:
        company = instrument("ZZZ", AssetClass.EQUITY, "NYSE")

        links = links_for(company)

        assert [link.kind for link in links] == [LinkKind.MARKET]
        assert "place de cotation" in (link_note_for(company, links) or "")

    def test_a_company_with_its_website_needs_no_note(self) -> None:
        company = instrument(
            "ZZZ", AssetClass.EQUITY, "NYSE", officialWebsite="https://example.com/"
        )

        assert link_note_for(company, links_for(company)) is None

    def test_the_history_page_follows_the_curve_the_currency_or_the_place(self) -> None:
        bund = instrument(
            "BUND-2035",
            AssetClass.BOND,
            "BONDS_EUR",
            officialCurve="BUNDESBANK_YIELD_CURVE",
        )
        dinar = instrument(
            "USDTND", AssetClass.FOREX, "FOREX", baseCurrency="USD", quoteCurrency="TND"
        )
        euro = instrument(
            "EURCHF", AssetClass.FOREX, "FOREX", baseCurrency="EUR", quoteCurrency="CHF"
        )
        yen = instrument(
            "USDJPY", AssetClass.FOREX, "FOREX", baseCurrency="USD", quoteCurrency="JPY"
        )
        tunis = instrument("BIAT", AssetClass.EQUITY, "BVMT")

        pages = [history_page_for(item) for item in (bund, dinar, euro, yen, tunis)]

        assert [urlsplit(page.url).hostname for page in pages if page is not None] == [
            "www.bundesbank.de",
            "www.bct.gov.tn",
            "www.ecb.europa.eu",
            "www.federalreserve.gov",
            "tunis-stockexchange.com",
        ]

    def test_every_history_page_is_a_checked_address(self) -> None:
        checked = {link.url for link in all_links()}

        assert {page.url for page in HISTORY_PAGES.values()} <= checked
        assert {page.url for page in CURVE_HISTORY_PAGES.values()} <= checked


def response(status: int, headers: dict[str, str] | None = None, text: str = "") -> httpx2.Response:
    return httpx2.Response(status, headers=headers or {}, text=text)


class TestClassification:
    @pytest.mark.parametrize(
        ("answer", "outcome"),
        [
            (response(200), LinkOutcome.REACHABLE),
            (response(404), LinkOutcome.DEAD),
            (response(410), LinkOutcome.DEAD),
            (response(403, {"cf-ray": "8d1e2f"}), LinkOutcome.BOT_PROTECTED),
            (response(403, {"server": "AkamaiGHost"}), LinkOutcome.BOT_PROTECTED),
            (response(503, text="<title>Just a moment...</title>"), LinkOutcome.BOT_PROTECTED),
            (response(403), LinkOutcome.UNREACHABLE),
            (response(500), LinkOutcome.UNREACHABLE),
        ],
    )
    def test_each_answer_is_classified(self, answer: httpx2.Response, outcome: LinkOutcome) -> None:
        assert classify(answer)[0] is outcome


def network(
    answers: dict[str, int], unknown_hosts: frozenset[str] = frozenset()
) -> tuple[httpx2.Client, list[str]]:
    asked: list[str] = []

    def answer(request: httpx2.Request) -> httpx2.Response:
        asked.append(str(request.url))
        if request.url.host in unknown_hosts:
            raise httpx2.ConnectError("[Errno 8] nodename nor servname provided") from (
                socket.gaierror(8, "nodename nor servname provided, or not known")
            )
        return httpx2.Response(answers.get(str(request.url), 200))

    return httpx2.Client(transport=httpx2.MockTransport(answer)), asked


class TestChecker:
    def test_links_are_checked_one_per_second_after_the_network_witnesses(self) -> None:
        client, asked = network({"https://example.org/gone": 404})
        pauses: list[float] = []
        checker = LinkChecker(client, lambda: NOW, pause=pauses.append)

        checks = checker.check_all(["https://example.org/ok", "https://example.org/gone"])

        assert asked[: len(NETWORK_WITNESSES)] == list(NETWORK_WITNESSES)
        assert [check.outcome for check in checks] == [LinkOutcome.REACHABLE, LinkOutcome.DEAD]
        assert pauses == [1.0]
        assert checks[1].checked_at == NOW

    def test_the_caller_hears_after_each_link_to_stay_alive_during_a_long_batch(self) -> None:
        client, _ = network({})
        heard: list[int] = []
        checker = LinkChecker(client, lambda: NOW, pause=lambda _: None)

        checker.check_all(
            ["https://example.org/a", "https://example.org/b"],
            after_each=lambda: heard.append(1),
        )

        assert len(heard) == 2

    def test_a_domain_that_no_longer_exists_is_dead_when_the_network_answers(self) -> None:
        client, _ = network({}, unknown_hosts=frozenset({"gone.example"}))

        [check] = LinkChecker(client, lambda: NOW, pause=lambda _: None).check_all(
            ["https://gone.example/"]
        )

        assert check.outcome is LinkOutcome.DEAD
        assert check.status_code is None

    def test_a_single_name_resolution_failure_is_retried_before_concluding(self) -> None:
        failures = {"www.jpmorganchase.com": 1}

        def answer(request: httpx2.Request) -> httpx2.Response:
            host = request.url.host
            if failures.get(host, 0) > 0:
                failures[host] -= 1
                raise httpx2.ConnectError("[Errno 8] nodename nor servname provided") from (
                    socket.gaierror(8, "nodename nor servname provided, or not known")
                )
            return httpx2.Response(200)

        client = httpx2.Client(transport=httpx2.MockTransport(answer))
        pauses: list[float] = []

        [check] = LinkChecker(client, lambda: NOW, pause=pauses.append).check_all(
            ["https://www.jpmorganchase.com/ir"]
        )

        # Une panne passagère du nom (constatée le 29/10) ne fait pas un lien mort
        assert check.outcome is LinkOutcome.REACHABLE
        assert 5.0 in pauses

    def test_a_network_outage_never_makes_a_link_dead(self) -> None:
        # Coupure du réseau : plus aucun nom ne se résout, témoins compris (constaté le 29/10)
        witnesses = frozenset({"www.federalreserve.gov", "www.ecb.europa.eu", "example.org"})
        client, _ = network({}, unknown_hosts=witnesses)

        with pytest.raises(NetworkUnavailableError):
            LinkChecker(client, lambda: NOW, pause=lambda _: None).check_all(
                ["https://example.org/"]
            )


def test_a_website_published_over_http_is_given_over_https() -> None:
    """Wikidata donne parfois `http://` : `link_checks` n'accepte que `https://`, et le relevé des
    données officielles s'arrêtait sur cette adresse (05/11/2026)."""
    assert secure_website("http://www.abbvie.com") == "https://www.abbvie.com"
    assert secure_website("https://www.abbvie.com") == "https://www.abbvie.com"


def test_a_company_keeps_a_secure_link() -> None:
    company = instrument("ABBV", AssetClass.EQUITY, "NYSE", officialWebsite="http://www.abbvie.com")

    assert [link.url for link in all_links([company]) if "abbvie" in link.url] == [
        "https://www.abbvie.com"
    ]
