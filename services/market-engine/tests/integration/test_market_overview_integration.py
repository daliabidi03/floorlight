"""Résumé des marchés sur une vraie base (ADR-022, F-MKT-19 à F-MKT-22) : historique choisi pour
que chaque variation se vérifie à la main, et ce qu'un visiteur voit ou ne voit pas.

30 séances jusqu'au lundi 26/10/2026, toutes plates sauf les deux dernières :
- AAPL (Yahoo Finance) : 100, puis 105 et 110, soit +4,7619 % sur un jour ; volume triplé ce jour ;
- KO (Yahoo Finance) : 50, puis 50 et 45, soit -10 % ;
- AB et AL (Bourse de Tunis, simulées) : 20, puis 21 (+5 %) ; 30, puis 27 (-10 %) ;
- SPX (Yahoo Finance) et TUNINDEX (simulé) : 5 000, puis 5 100 ; 9 000, puis 9 090 (+1 %).
Taux à 10 ans des États-Unis : courbes plates à 4 % le 23/10, puis 4,5 % le 26/10.
"""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any, cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.api.home_snapshots import HOME_PERIOD, home_snapshots, summary_key
from app.domain.candles import Candle, CandleSeries, Timeframe
from app.domain.instrument_logo import LogoKind
from app.domain.official_curve import OfficialCurve
from app.domain.synthetic_history import business_days_before
from app.services.candle_repository import CandleRepository
from app.services.candle_service import CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSourceRepository
from app.services.history_service import ensure_history
from app.services.instrument_logo_repository import InstrumentLogoRepository
from app.services.logo_download import DownloadedLogo
from app.services.market_overview_service import MarketOverviewService, Movers
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.period_statistics_repository import PeriodStatisticsRepository
from app.services.period_statistics_service import PeriodStatisticsRefresh
from app.services.simulation_repository import SimulationRepository
from app.services.snapshot_warmer import SnapshotWarmer
from tests.integration.conftest import FIXED_NOW

AuthorizationHeader = Callable[..., dict[str, str]]
TODAY = date(2026, 10, 27)
SESSIONS = 30
# (symbole, cours plat, avant-dernière clôture, dernière clôture)
SEEDED = (
    ("AAPL", "100", "105", "110"),
    ("KO", "50", "50", "45"),
    ("AB", "20", "20", "21"),
    ("AL", "30", "30", "27"),
    ("SPX", "5000", "5000", "5100"),
    ("TUNINDEX", "9000", "9000", "9090"),
)
SYMBOLS = [symbol for symbol, *_ in SEEDED]
CURVE_DAYS = (date(2026, 10, 23), date(2026, 10, 26))


def history(flat: str, before_last: str, last: str, last_volume: int) -> list[Candle]:
    days = business_days_before(TODAY, SESSIONS)
    closes = [Decimal(flat)] * (SESSIONS - 2) + [Decimal(before_last), Decimal(last)]
    volumes = [1_000] * (SESSIONS - 1) + [last_volume]
    return [
        Candle(datetime(d.year, d.month, d.day, tzinfo=UTC), c, c, c, c, v)
        for d, c, v in zip(days, closes, volumes, strict=True)
    ]


@pytest.fixture(scope="module")
def measured(database_engine: Engine) -> Iterator[None]:
    """Historique choisi, mesures de période relevées pour ces seuls symboles, courbes du Trésor."""
    candles = CandleRepository(database_engine)
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM candles WHERE symbol = ANY(:symbols) AND series <> 'HISTORICAL'"),
            {"symbols": SYMBOLS},
        )
    for symbol, flat, before_last, last in SEEDED:
        volume = 3_000 if symbol == "AAPL" else 1_000
        candles.replace_history(symbol, history(flat, before_last, last, volume), "SYNTHETIC")
    OfficialCurveRepository(database_engine).save(
        [
            OfficialCurve("US_TREASURY", day, level, 0.0, 0.0, 1.0, FIXED_NOW)
            for day, level in zip(CURVE_DAYS, (0.04, 0.045), strict=True)
        ]
    )
    refresh = PeriodStatisticsRefresh(
        CandleService(
            candles,
            CatalogueRepository(database_engine),
            SimulationRepository(database_engine),
            DataSourceRepository(database_engine),
        ),
        CatalogueRepository(database_engine),
        PeriodStatisticsRepository(database_engine),
        lambda: FIXED_NOW,
    )
    assert refresh.refresh(SYMBOLS) == len(SYMBOLS)
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM period_statistics"))
        connection.execute(
            text(
                "DELETE FROM official_curves"
                " WHERE curve = 'US_TREASURY' AND curve_date = ANY(:days)"
            ),
            {"days": list(CURVE_DAYS)},
        )
    for symbol in SYMBOLS:
        candles.replace_history(symbol, [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


def get(api: TestClient, path: str, headers: dict[str, str] | None = None, **params: Any) -> Any:
    response = api.get(path, params=params, headers=headers or {})
    assert response.status_code == 200, response.text
    return response.json()


def symbols_of(items: list[dict[str, Any]]) -> list[str]:
    return [item["symbol"] for item in items]


class TestMovers:
    def test_a_trader_sees_every_instrument_ranked_by_its_change(
        self,
        api: TestClient,
        authorization: AuthorizationHeader,
        measured: None,
        real_delayed_mode: None,
    ) -> None:
        body = get(
            api, "/api/v1/market/overview/movers", authorization(), assetClass="EQUITY", limit=5
        )

        # AB et AL sont simulées : elles ne se classent pas parmi les cours réels (règle d'or 19)
        assert body["measured"] == 2
        assert body["restricted"] == 0
        assert symbols_of(body["gainers"]) == ["AAPL"]
        assert symbols_of(body["losers"]) == ["KO"]
        apple = body["gainers"][0]
        assert apple["changeRatio"] == pytest.approx(110 / 105 - 1)
        assert apple["change"] == pytest.approx(5.0)
        assert apple["lastValue"] == 110
        assert apple["lastDay"] == "2026-10-26"
        assert apple["provider"] == "YAHOO_FINANCE"
        assert apple["providerName"] == "Yahoo Finance"
        # Volume du jour 3 000 contre 1 000 d'habitude
        assert symbols_of(body["mostActive"])[0] == "AAPL"
        assert apple["relativeVolume"] == pytest.approx(3.0)

    def test_the_tunis_tab_ranks_its_simulated_shares_among_themselves(
        self,
        api: TestClient,
        authorization: AuthorizationHeader,
        measured: None,
        real_delayed_mode: None,
    ) -> None:
        body = get(
            api,
            "/api/v1/market/overview/movers",
            authorization(),
            assetClass="EQUITY",
            marketCode="BVMT",
            limit=5,
        )

        # +5 % pour AB, -10 % pour AL, chacune avec sa nature : aucun fournisseur
        assert symbols_of(body["gainers"]) == ["AB"]
        assert symbols_of(body["losers"]) == ["AL"]
        assert body["gainers"][0]["provider"] is None

    def test_a_visitor_only_sees_simulated_instruments_and_counts_the_others(
        self, api: TestClient, database_engine: Engine, measured: None
    ) -> None:
        body = get(api, "/api/v1/market/public/overview/movers", assetClass="EQUITY", limit=5)

        with database_engine.connect() as connection:
            third_party = connection.execute(
                text(
                    "SELECT count(*) FROM instruments WHERE is_active AND asset_class = 'EQUITY'"
                    " AND quote_provider IN ('YAHOO_FINANCE', 'BCT')"
                )
            ).scalar_one()
        assert body["measured"] == 2
        assert body["restricted"] == third_party
        assert symbols_of(body["gainers"]) == ["AB"]
        assert symbols_of(body["losers"]) == ["AL"]
        every = [*body["gainers"], *body["losers"], *body["mostActive"], *body["mostVolatile"]]
        assert {item["provider"] for item in every} == {None}

    def test_the_change_follows_a_new_live_close_without_a_new_measure(
        self,
        api: TestClient,
        authorization: AuthorizationHeader,
        database_engine: Engine,
        measured: None,
        simulated_mode: None,
    ) -> None:
        live = Decimal("23")
        today = datetime(TODAY.year, TODAY.month, TODAY.day, tzinfo=UTC)
        CandleRepository(database_engine).save_aggregated(
            [("AB", Timeframe.D1, Candle(today, live, live, live, live, 0), 0)],
            CandleSeries.LIVE,
            lambda _symbol: "SIMULATED",
        )
        try:
            body = get(api, "/api/v1/market/overview/movers", authorization(), assetClass="EQUITY")
        finally:
            with database_engine.begin() as connection:
                connection.execute(
                    text("DELETE FROM candles WHERE symbol = 'AB' AND series = 'LIVE'")
                )

        first = body["gainers"][0]
        # La séance du jour compare 23 à la veille (21) : +9,5238 %
        assert first["symbol"] == "AB"
        assert first["lastDay"] == "2026-10-27"
        assert first["changeRatio"] == pytest.approx(23 / 21 - 1)

    def test_two_signed_in_readers_share_one_computation(
        self,
        api: TestClient,
        authorization: AuthorizationHeader,
        measured: None,
        simulated_mode: None,
        monkeypatch: pytest.MonkeyPatch,
    ) -> None:
        """Le calcul parcourt tout le catalogue : deux appels simultanés bloquaient tout le service
        45 s sur la plateforme réelle (04/11/2026)."""
        computations: list[None] = []
        original = MarketOverviewService.movers

        def counted(self: MarketOverviewService, *args: Any, **kwargs: Any) -> Movers:
            computations.append(None)
            return original(self, *args, **kwargs)

        monkeypatch.setattr(MarketOverviewService, "movers", counted)

        first = get(api, "/api/v1/market/overview/movers", authorization(), limit=3)
        second = get(api, "/api/v1/market/overview/movers", authorization(), limit=3)

        assert second == first
        assert len(computations) == 1

    def test_a_month_starts_from_the_close_before_its_twenty_one_sessions(
        self, api: TestClient, authorization: AuthorizationHeader, measured: None
    ) -> None:
        body = get(
            api,
            "/api/v1/market/overview/movers",
            authorization(),
            assetClass="EQUITY",
            period="ONE_MONTH",
        )

        apple = next(item for item in body["gainers"] if item["symbol"] == "AAPL")
        # Départ 100 il y a 21 séances, dernière clôture 110 : +10 %
        assert apple["startValue"] == 100
        assert apple["changeRatio"] == pytest.approx(0.10)
        assert len(apple["points"]) == 22
        assert apple["points"][-1]["value"] == 110

    def test_an_unknown_period_is_refused(self, api: TestClient) -> None:
        response = api.get("/api/v1/market/public/overview/movers", params={"period": "TWO_DAYS"})
        assert response.status_code == 400


class TestSummary:
    def test_a_visitor_sees_the_names_of_restricted_indices_without_any_figure(
        self, api: TestClient, measured: None
    ) -> None:
        body = get(api, "/api/v1/market/public/overview/summary")

        indices = {item["symbol"]: item for item in body["indices"]}
        assert next(iter(indices)) == "SPX"
        assert indices["SPX"]["isRestricted"] is True
        assert indices["SPX"]["lastValue"] is None
        assert indices["SPX"]["points"] == []
        assert indices["TUNINDEX"]["isRestricted"] is False
        assert indices["TUNINDEX"]["changeRatio"] == pytest.approx(0.01)

    def test_the_ten_year_rate_is_read_on_the_official_curve(
        self, api: TestClient, measured: None
    ) -> None:
        body = get(api, "/api/v1/market/public/overview/summary")

        rate = next(item for item in body["indicators"] if item["symbol"] == "US10Y")
        # Courbe plate : 4 % puis 4,5 % à toutes les échéances ; +0,5 point
        assert rate["kind"] == "RATE"
        assert rate["unit"] == "%"
        assert rate["lastValue"] == pytest.approx(4.5)
        assert rate["change"] == pytest.approx(0.5)
        assert rate["changeRatio"] is None
        assert rate["lastDay"] == "2026-10-26"
        assert rate["sources"][0]["code"] == "US_TREASURY"

    def test_the_ten_year_rate_wears_the_flag_of_its_issuer(
        self, api: TestClient, measured: None, database_engine: Engine
    ) -> None:
        # Le drapeau américain est gardé pour une obligation du Trésor (EXT-65) : le taux le reprend
        InstrumentLogoRepository(database_engine).save_all(
            [
                DownloadedLogo(
                    symbol="UST-2028",
                    kind=LogoKind.FLAG,
                    media_type="image/webp",
                    image=b"drapeau",
                    source_page="https://commons.wikimedia.org/wiki/File:Flag_of_the_United_States.svg",
                    licence="Public domain",
                    author="Dbenbenn",
                    fetched_at=FIXED_NOW,
                )
            ]
        )
        try:
            body = get(api, "/api/v1/market/public/overview/summary")
        finally:
            with database_engine.begin() as connection:
                connection.execute(text("DELETE FROM instrument_logos WHERE symbol = 'UST-2028'"))

        rate = next(item for item in body["indicators"] if item["symbol"] == "US10Y")
        assert rate["logoUrl"] == "/api/v1/market/public/logos/UST-2028"

    def test_a_trader_sees_the_figures_of_every_index(
        self, api: TestClient, authorization: AuthorizationHeader, measured: None
    ) -> None:
        body = get(api, "/api/v1/market/overview/summary", authorization())

        spx = next(item for item in body["indices"] if item["symbol"] == "SPX")
        assert spx["isRestricted"] is False
        assert spx["changeRatio"] == pytest.approx(0.02)
        assert body["measuredAt"] is not None


class TestSeries:
    def test_the_big_chart_of_a_month_has_its_twenty_two_closes(
        self, api: TestClient, authorization: AuthorizationHeader, measured: None
    ) -> None:
        body = get(api, "/api/v1/market/overview/series/AB", authorization(), period="ONE_MONTH")

        assert len(body["points"]) == 22
        assert body["points"][-1]["value"] == 21
        assert body["changeRatio"] == pytest.approx(0.05)
        assert body["sources"][0]["code"] == "SYNTHETIC"
        assert body["hasSyntheticHistory"] is True

    def test_a_visitor_has_no_public_chart_of_a_third_party_instrument(
        self, api: TestClient, measured: None
    ) -> None:
        response = api.get("/api/v1/market/public/overview/series/AAPL")

        assert response.status_code == 404
        assert response.json()["code"] == "INSTRUMENT_NOT_FOUND"

    def test_a_visitor_sees_the_chart_of_a_simulated_index_and_of_a_rate(
        self, api: TestClient, measured: None
    ) -> None:
        index = get(api, "/api/v1/market/public/overview/series/TUNINDEX", period="ONE_WEEK")
        rate = get(api, "/api/v1/market/public/overview/series/US10Y")

        assert index["lastValue"] == 9090
        assert rate["lastValue"] == pytest.approx(4.5)

    def test_the_trader_routes_need_a_token(self, api: TestClient) -> None:
        assert api.get("/api/v1/market/overview/summary").status_code == 401


class TestPublicFacts:
    def test_the_figures_count_the_catalogue_places_and_official_sources(
        self, api: TestClient, database_engine: Engine
    ) -> None:
        body = get(api, "/api/v1/market/public/figures")

        with database_engine.connect() as connection:
            active = connection.execute(
                text("SELECT count(*) FROM instruments WHERE is_active")
            ).scalar_one()
            indices = connection.execute(
                text("SELECT count(*) FROM instruments WHERE is_active AND asset_class = 'INDEX'")
            ).scalar_one()
            official = connection.execute(
                text("SELECT count(*) FROM data_sources WHERE is_official")
            ).scalar_one()
        assert body["instruments"] == active
        assert body["tradable"] == active - indices
        assert sum(item["instruments"] for item in body["byAssetClass"]) == active
        assert body["catalogueBuiltAt"].startswith("2026-10-30")
        for count in body["byAssetClass"]:
            assert all(origin["url"].startswith("https://") for origin in count["origins"])
        assert body["officialSources"] == official
        # Un seul nombre de places sur tout le site (EXT-241, V-01) : celles du registre public,
        # celui de la page « Places boursières du monde »
        registry = get(api, "/api/v1/market/public/place-registry")
        assert body["places"] == len(registry["places"])

    def test_a_visitor_finds_an_instrument_by_isin_or_with_a_typo_without_any_price(
        self, api: TestClient
    ) -> None:
        by_isin = get(api, "/api/v1/market/public/instruments/search", q="US1912161007")
        with_typo = get(api, "/api/v1/market/public/instruments/search", q="coca colla")

        assert by_isin[0]["symbol"] == "KO"
        assert by_isin[0]["matched"] == "ISIN"
        assert "KO" in [hit["symbol"] for hit in with_typo]
        assert not any("price" in key.lower() for key in by_isin[0])

    def test_public_news_are_limited_to_twelve_titles(self, api: TestClient) -> None:
        assert api.get("/api/v1/market/public/news", params={"limit": 13}).status_code == 400
        assert get(api, "/api/v1/market/public/news", limit=12)["articles"] is not None


class TestHomeSnapshots:
    """L'accueil lit des réponses préparées d'avance, sur la vraie base (EXT-92, ADR-068)."""

    def test_the_prepared_summary_is_what_a_visitor_reads(
        self, api: TestClient, database_engine: Engine, measured: None
    ) -> None:
        app = cast("FastAPI", api.app)
        cache = app.state.public_responses
        warmer = SnapshotWarmer(cache, home_snapshots(database_engine, app.state.clock))

        # Six instantanés : résumé et classements (visiteur, connecté), économie, calendrier
        assert warmer.warm_once() == len(home_snapshots(database_engine, app.state.clock))
        prepared = cache.get_or_compute(
            summary_key(HOME_PERIOD, is_public=True), 15.0, lambda: "non préparé"
        )
        body = get(api, "/api/v1/market/public/overview/summary", period="ONE_DAY")

        assert prepared != "non préparé"
        assert body == prepared.model_dump(mode="json", by_alias=True)
