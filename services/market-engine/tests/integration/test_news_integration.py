"""Fil d'actualités sur une vraie base : collecte (faux serveur HTTP), sélection par instrument."""

from collections.abc import Callable, Iterator
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.services.news_collector import NewsCollectionReport, collect_news

AuthorizationHeader = Callable[..., dict[str, str]]
FIXTURES = Path(__file__).parents[1] / "fixtures" / "news"
ROUTE = "/api/v1/market/news"
COLLECTED_AT = datetime(2026, 10, 28, 3, 0, tzinfo=UTC)
FEED_FILES = {
    "https://www.ecb.europa.eu/rss/press.html": "ecb.xml",
    "https://www.federalreserve.gov/feeds/press_all.xml": "fed.xml",
    "https://www.snb.ch/public/en/rss/news": "snb.xml",
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s=KO&region=US&lang=en-US": "yahoo-KO.xml",
    # Le même article dans le flux de JPMorgan : ses étiquettes s'ajoutent, sans doublon
    "https://feeds.finance.yahoo.com/rss/2.0/headline?s=JPM&region=US&lang=en-US": "yahoo-KO.xml",
    # Exemples inventés aux formats du FT (RSS 2.0), de la BRI (RSS 1.0) et d'AllAfrica
    "https://www.ft.com/markets?format=rss": "ft-markets.xml",
    "https://www.bis.org/doclist/cbspeeches.rss": "bis-speeches.rdf",
    "https://fr.allafrica.com/tools/headlines/rdf/tunisia/headlines.rdf": "allafrica-tunisie.xml",
}


def serve_feeds(requests: list[str], files: dict[str, str] = FEED_FILES) -> httpx2.Client:
    """Les extraits pour 8 flux ; tous les autres répondent 404 (flux en panne)."""

    def handler(request: httpx2.Request) -> httpx2.Response:
        url = str(request.url)
        requests.append(url)
        name = files.get(url)
        if name is None:
            return httpx2.Response(404, content=b"introuvable")
        return httpx2.Response(200, content=(FIXTURES / name).read_bytes())

    return httpx2.Client(transport=httpx2.MockTransport(handler))


@dataclass(frozen=True)
class Collection:
    report: NewsCollectionReport
    requests: list[str]


@pytest.fixture
def collected(database_engine: Engine) -> Iterator[Collection]:
    """Une collecte complète ; la base est remise en état après le test."""
    requests: list[str] = []
    with serve_feeds(requests) as client:
        report = collect_news(database_engine, client, COLLECTED_AT, pause=lambda _: None)
    yield Collection(report, requests)
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM news_articles"))
        connection.execute(text("UPDATE news_feeds SET last_fetched_at = NULL, last_error = NULL"))
        connection.execute(text("UPDATE data_sources SET retrieved_at = NULL WHERE kind = 'RSS'"))


def test_every_active_feed_is_read_and_a_broken_one_does_not_stop_the_others(
    collected: Collection, database_engine: Engine
) -> None:
    # 5 banques centrales, 16 flux d'éditeurs (BBC, FT, BRI, AllAfrica, African Manager,
    # Banque du Canada) et un flux Yahoo pour chacun des 53 instruments qui y ont un symbole
    assert len(collected.requests) == 74
    assert collected.report.articles == {
        "ALLAFRICA_TUNISIE_FR": 2,
        "BIS_SPEECHES": 2,
        "ECB_PRESS": 2,
        "FED_PRESS": 2,
        "FT_MARKETS": 2,
        "SNB_NEWS": 2,
        "YAHOO_JPM": 3,
        "YAHOO_KO": 3,
    }
    assert len(collected.report.failures) == 66
    with database_engine.connect() as connection:
        errors: dict[str, str | None] = {
            row.code: row.last_error
            for row in connection.execute(text("SELECT code, last_error FROM news_feeds"))
        }
    assert errors["ECB_PRESS"] is None
    assert "404" in str(errors["BOE_NEWS"])


@pytest.mark.usefixtures("collected")
def test_an_article_shared_by_two_feeds_is_kept_once_with_both_symbols(
    database_engine: Engine,
) -> None:
    with database_engine.connect() as connection:
        rows = connection.execute(
            text("SELECT symbols FROM news_articles WHERE link LIKE 'https://finance.yahoo.com%'")
        ).all()

    assert [row.symbols for row in rows] == [["JPM", "KO"]] * 3


@pytest.mark.usefixtures("collected")
def test_the_latest_headlines_come_with_their_publisher_and_sources(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, headers=authorization()).json()

    assert len(body["articles"]) == 15
    dates = [article["publishedAt"] for article in body["articles"]]
    assert dates == sorted(dates, reverse=True)
    first = body["articles"][0]
    assert first == {
        "title": "Exemple inventé : la Bourse de Tunis termine en hausse, le TUNINDEX gagne 0,4 %",
        "link": "https://fr.allafrica.com/stories/exemple-tunindex.html",
        "publishedAt": "2026-10-28T02:50:00Z",
        "publisher": "AllAfrica",
        "source": "ALLAFRICA_RSS",
        "attribution": "AllAfrica",
        "language": "fr",
        "theme": "TUNISIA",
        "symbols": ["TUNINDEX"],
        "zones": ["TN"],
    }
    sources = {source["code"]: source for source in body["sources"]}
    assert set(sources) == {
        "YAHOO_FINANCE_RSS",
        "ECB_RSS",
        "FED_RSS",
        "SNB_RSS",
        "FT_RSS",
        "BIS_RSS",
        "ALLAFRICA_RSS",
    }
    # AllAfrica exige un lien vers sa page d'accueil : celui de la source citée
    assert sources["ALLAFRICA_RSS"]["url"] == "https://allafrica.com"
    assert sources["ECB_RSS"]["retrievedAt"] == "2026-10-28T03:00:00Z"
    assert body["lastCollectedAt"] == "2026-10-28T03:00:00Z"


@pytest.fixture
def old_http_link(database_engine: Engine) -> Iterator[str]:
    """Un article gardé avant `secure_link`, retiré après le test pour ne pas gêner les suivants."""
    link = "http://www.boj.or.jp/en/about/release_2026/exemple.htm"
    with database_engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO news_articles (link, title, published_at, feed_code, fetched_at) "
                "SELECT :link, 'Exemple inventé', now(), code, now() FROM news_feeds LIMIT 1"
            ),
            {"link": link},
        )
    yield link
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM news_articles WHERE link = :link"), {"link": link})


@pytest.mark.usefixtures("collected")
def test_an_old_link_in_http_is_served_in_https(
    api: TestClient, authorization: AuthorizationHeader, old_http_link: str
) -> None:
    links = {
        article["link"] for article in api.get(ROUTE, headers=authorization()).json()["articles"]
    }

    assert old_http_link not in links
    assert old_http_link.replace("http://", "https://") in links


@pytest.mark.usefixtures("collected")
def test_an_equity_gets_the_headlines_of_its_own_feed(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"symbol": "KO", "limit": 50}, headers=authorization()).json()

    assert len(body["articles"]) == 3
    assert {article["publisher"] for article in body["articles"]} == {"Yahoo Finance"}


@pytest.mark.usefixtures("collected")
def test_several_instruments_get_the_headlines_of_any_of_them(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    # Les positions d'un portefeuille (tableau de bord) : Coca-Cola et Airbus en une requête
    body = api.get(
        ROUTE,
        params=[("symbol", "KO"), ("symbol", "AIR"), ("limit", "50")],
        headers=authorization(),
    ).json()

    assert len(body["articles"]) == 4
    assert all({"KO", "AIR"} & set(article["symbols"]) for article in body["articles"])
    assert "Exemple inventé : Airbus and Goldman Sachs lift European stocks" in {
        article["title"] for article in body["articles"]
    }


def test_too_many_instruments_or_an_unknown_one_among_them_is_refused(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    too_many = {"symbol": ["KO"] * 51}
    assert api.get(ROUTE, params=too_many, headers=authorization()).status_code == 400
    unknown = {"symbol": ["KO", "ZZZ"]}
    assert api.get(ROUTE, params=unknown, headers=authorization()).status_code == 404


@pytest.mark.usefixtures("collected")
def test_a_currency_pair_gets_the_news_of_both_central_banks(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"symbol": "EURUSD"}, headers=authorization()).json()

    # Les deux banques centrales, et les titres qui citent l'euro
    assert {article["publisher"] for article in body["articles"]} == {
        "Banque centrale européenne",
        "Réserve fédérale",
        "Banque des règlements internationaux",
        "AllAfrica",
    }


@pytest.mark.usefixtures("collected")
def test_a_bond_gets_the_news_of_the_central_bank_of_its_currency(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, params={"symbol": "UST-2035"}, headers=authorization()).json()

    assert {article["zones"][0] for article in body["articles"]} == {"US"}
    assert len(body["articles"]) == 2


@pytest.mark.usefixtures("collected")
def test_a_headline_is_linked_to_the_instruments_it_names(database_engine: Engine) -> None:
    with database_engine.connect() as connection:
        rows = connection.execute(text("SELECT title, symbols FROM news_articles")).all()
    symbols: dict[str, list[str]] = {row.title: row.symbols for row in rows}

    assert symbols["Exemple inventé : Brent climbs as supply tightens"] == ["BZ"]
    # « Goldman » n'est pas de l'or
    assert symbols["Exemple inventé : Airbus and Goldman Sachs lift European stocks"] == ["AIR"]
    assert symbols["Exemple inventé : le dinar se stabilise face à l\u2019euro"] == [
        "EURTND",
        "EURUSD",
        "USDTND",
    ]
    assert symbols["Exemple inventé : the outlook for the euro and the Swiss franc"] == [
        "EURUSD",
        "USDCHF",
    ]


@pytest.mark.usefixtures("collected")
def test_the_headlines_are_filtered_by_source_language_theme_and_asset_class(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    def titles(**params: str) -> list[str]:
        body = api.get(ROUTE, params={**params, "limit": 50}, headers=authorization()).json()
        return [article["title"] for article in body["articles"]]

    ft = api.get(ROUTE, params={"source": "FT_RSS"}, headers=authorization()).json()["articles"]
    assert {article["attribution"] for article in ft} == {"© The Financial Times Limited 2026"}
    assert len(ft) == 2
    assert len(titles(language="fr")) == 2
    assert len(titles(theme="TUNISIA")) == 2
    # Les matières premières : le titre qui cite le Brent (et aucun flux du thème ici)
    assert titles(assetClass="COMMODITY") == ["Exemple inventé : Brent climbs as supply tightens"]
    # Une action : son flux Yahoo, et le titre qui la cite
    assert titles(assetClass="EQUITY", language="en", source="FT_RSS") == [
        "Exemple inventé : Airbus and Goldman Sachs lift European stocks"
    ]


@pytest.mark.usefixtures("collected")
def test_the_headlines_are_filtered_by_period_and_by_words_of_their_title(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    """L'horloge du service marque le mardi 27/10/2026 à 14:00 UTC."""

    def titles(**params: str) -> list[str]:
        body = api.get(ROUTE, params={**params, "limit": 50}, headers=authorization()).json()
        return [article["title"] for article in body["articles"]]

    last_day = titles(period="DAY")
    # Publié le 27/10 à 00:00 UTC : dans les dernières 24 heures ; le 26/10 à 09:00 UTC : non
    assert "October 2026 euro area bank lending survey" in last_day
    assert not any(title.startswith("Survey on the Access") for title in last_day)
    # Les communiqués de la Fed des 13 et 16/10 : dans le mois, pas dans la semaine
    assert not any(title.startswith("Federal Reserve Board") for title in titles(period="WEEK"))
    assert any(title.startswith("Federal Reserve Board") for title in titles(period="MONTH"))
    # Sans casse ni accents ; « % » est cherché tel quel
    assert titles(title="EXEMPLE INVENTE : brent") == [
        "Exemple inventé : Brent climbs as supply tightens"
    ]
    assert titles(title="gagne 0,4 %") == [
        "Exemple inventé : la Bourse de Tunis termine en hausse, le TUNINDEX gagne 0,4 %"
    ]
    assert titles(title="100%") == []
    assert api.get(ROUTE, params={"title": "x" * 81}, headers=authorization()).status_code == 400
    assert api.get(ROUTE, params={"period": "YEAR"}, headers=authorization()).status_code == 400


@pytest.mark.usefixtures("collected")
def test_the_dinar_and_the_tunindex_get_the_tunisian_news(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    def publishers(symbol: str) -> list[str]:
        body = api.get(ROUTE, params={"symbol": symbol}, headers=authorization()).json()
        return sorted(article["publisher"] for article in body["articles"])

    # Zone tunisienne (AllAfrica Tunisie) ; et pour USD/TND, la Réserve fédérale
    assert publishers("TUNINDEX") == ["AllAfrica", "AllAfrica"]
    assert publishers("USDTND") == [
        "AllAfrica",
        "AllAfrica",
        "Réserve fédérale",
        "Réserve fédérale",
    ]


def test_a_publisher_that_forbids_archiving_keeps_only_its_current_headlines(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine
) -> None:
    ft = "https://www.ft.com/markets?format=rss"
    later = {ft: "ft-markets-later.xml"}
    try:
        with serve_feeds([], {ft: "ft-markets.xml"}) as client:
            collect_news(database_engine, client, COLLECTED_AT, pause=lambda _: None)
        with serve_feeds([], later) as client:
            report = collect_news(database_engine, client, COLLECTED_AT, pause=lambda _: None)

        body = api.get(ROUTE, params={"source": "FT_RSS"}, headers=authorization()).json()
        # Le titre sur Airbus est sorti du flux du FT : il n'est plus gardé
        assert [article["title"] for article in body["articles"]] == [
            "Exemple inventé : gold steadies after Fed decision",
            "Exemple inventé : Brent climbs as supply tightens",
        ]
        assert report.purged >= 1
    finally:
        with database_engine.begin() as connection:
            connection.execute(text("DELETE FROM news_articles"))
            connection.execute(
                text("UPDATE news_feeds SET last_fetched_at = NULL, last_error = NULL")
            )


def test_the_filters_offer_the_sources_and_languages_of_the_active_feeds(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(f"{ROUTE}/filters", headers=authorization()).json()

    assert len(body["sources"]) == 12
    assert {"BBC_RSS", "FT_RSS", "ALLAFRICA_RSS", "AFRICAN_MANAGER_RSS"} <= {
        source["code"] for source in body["sources"]
    }
    assert body["languages"] == ["en", "fr"]
    assert "TUNISIA" in body["themes"]


def test_without_any_collection_the_feed_is_empty(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, headers=authorization()).json()

    assert body["articles"] == []
    assert body["lastCollectedAt"] is None


def test_an_unknown_or_malformed_symbol_is_refused(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, params={"symbol": "ZZZ"}, headers=authorization()).status_code == 404
    malformed = api.get(ROUTE, params={"symbol": "ko;"}, headers=authorization())
    assert (malformed.status_code, malformed.json()["code"]) == (400, "VALIDATION_FAILED")
    assert api.get(ROUTE, params={"limit": 0}, headers=authorization()).status_code == 400


def test_reading_the_news_requires_the_market_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get(ROUTE, headers=authorization("portfolio:manage")).status_code == 403


@pytest.mark.usefixtures("collected")
def test_a_price_move_finds_what_was_said_around_it(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(
        "/api/v1/market/instruments/KO/moves/2026-10-27/context", headers=authorization()
    ).json()

    assert body["firstDay"] == "2026-10-26"
    assert body["lastDay"] == "2026-10-28"
    assert body["articles"]
    assert all(item["dayDistance"] in (-1, 0, 1) for item in body["articles"])
    assert all(item["link"].startswith("https://") for item in body["articles"])
    assert "ne prouve pas" in body["warning"]
    assert body["sentence"].startswith("Autour de cette séance")


@pytest.mark.usefixtures("collected")
def test_a_price_move_without_news_says_so(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(
        "/api/v1/market/instruments/KO/moves/2020-03-16/context", headers=authorization()
    ).json()

    assert body["articles"] == []
    assert body["sentence"].startswith("Aucune explication trouvée")


def test_a_price_move_of_an_unknown_instrument_is_refused(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    missing = api.get(
        "/api/v1/market/instruments/INCONNU/moves/2026-10-27/context", headers=authorization()
    )
    invalid = api.get("/api/v1/market/instruments/KO/moves/hier/context", headers=authorization())

    assert missing.status_code == 404
    assert invalid.status_code == 400
