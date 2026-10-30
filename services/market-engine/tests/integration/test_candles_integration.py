"""Bougies sur une vraie base : historique synthétique, enregistrement du direct, graphique."""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.candles import Candle, CandleSeries, Timeframe
from app.domain.synthetic_history import business_days_before
from app.services.candle_repository import CandleRepository
from app.services.candle_service import CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.history_service import HISTORY_TRADING_DAYS, ensure_history
from app.services.simulation_repository import SimulationRepository
from tests.integration.catalogue_facts import CATALOGUE_SIZE

AuthorizationHeader = Callable[..., dict[str, str]]
TODAY = date(2026, 10, 27)


def simulated(symbol: str) -> str:
    """Source des bougies du fil simulé, quel que soit l'instrument."""
    return "SIMULATED"


@pytest.fixture
def replay_mode(database_engine: Engine) -> Iterator[None]:
    """Rejeu historique parti du 01/06/2026 le temps du test : l'historique s'arrête la veille."""
    with database_engine.begin() as connection:
        original = connection.execute(
            text("SELECT mode, replay_start_date FROM engine_settings")
        ).one()
        connection.execute(
            text(
                "UPDATE engine_settings SET mode = 'HISTORICAL_REPLAY', "
                "replay_start_date = DATE '2026-06-01'"
            )
        )
    yield
    with database_engine.begin() as connection:
        connection.execute(
            text("UPDATE engine_settings SET mode = :mode, replay_start_date = :start"),
            {"mode": original.mode, "start": original.replay_start_date},
        )


@pytest.fixture
def engine_days(database_engine: Engine) -> Iterator[CandleRepository]:
    """Journées du moteur ajoutées par le test, retirées ensuite (les autres tests lisent KO)."""
    yield CandleRepository(database_engine)
    with database_engine.begin() as connection:
        connection.execute(
            text(
                "DELETE FROM candles WHERE symbol IN ('KO', 'EURUSD') AND timeframe = 'D1' "
                "AND series IN ('LIVE', 'REPLAY')"
            )
        )


def candle_service(database_engine: Engine) -> CandleService:
    return CandleService(
        CandleRepository(database_engine),
        CatalogueRepository(database_engine),
        SimulationRepository(database_engine),
        DataSourceRepository(database_engine),
    )


def daily_candle(day: date, close: str) -> Candle:
    price = Decimal(close)
    return Candle(datetime(day.year, day.month, day.day, tzinfo=UTC), price, price, price, price, 0)


def assert_closes_match_the_charts(service: CandleService, symbols: list[str]) -> None:
    """Les clôtures lues ensemble sont celles du graphique D1 de chaque symbole, et ses sources."""
    together = service.daily_closes(symbols, 400)
    charts = [service.chart(symbol, Timeframe.D1, 400) for symbol in symbols]
    for symbol, chart in zip(symbols, charts, strict=True):
        assert together.closes[symbol] == {
            item.candle.open_time.date(): float(item.candle.close) for item in chart.candles
        }
    assert {source.code for source in together.sources} == {
        source.code for chart in charts for source in chart.sources
    }


@pytest.fixture(scope="module")
def history(database_engine: Engine) -> int:
    """Historique synthétique de tous les instruments (une seule fois pour ce module), créé ici
    même si un autre module de tests l'a déjà créé : le résultat ne dépend pas de l'ordre."""
    with database_engine.begin() as connection:
        # L'historique et ses bornes s'effacent ensemble, comme l'application les écrit
        connection.execute(text("DELETE FROM candles WHERE series = 'HISTORICAL'"))
        connection.execute(text("DELETE FROM history_ranges"))
    return ensure_history(database_engine, TODAY)


def test_every_instrument_gets_five_years_of_synthetic_history(
    history: int, database_engine: Engine
) -> None:
    ranges = CandleRepository(database_engine).history_ranges()
    reference = SimulationRepository(database_engine).reference_prices()
    last_close = CandleRepository(database_engine).load(
        "KO", Timeframe.D1, [CandleSeries.HISTORICAL], 1
    )

    assert history == CATALOGUE_SIZE
    assert len(ranges) == CATALOGUE_SIZE
    assert ranges["KO"].last_day == date(2026, 10, 26)  # veille de la date de référence
    assert ranges["KO"].source == "SYNTHETIC"
    assert last_close[0].candle.close == reference["KO"]  # raccord exact
    assert ensure_history(database_engine, TODAY) == 0  # rien à refaire


def test_daily_candles_cite_their_source(
    history: int, api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get(
        "/api/v1/market/instruments/KO/candles",
        params={"timeframe": "D1", "limit": 300},
        headers=authorization(),
    )

    body = response.json()
    assert response.status_code == 200
    assert body["timeframe"] == "D1"
    assert len(body["candles"]) == 300
    assert body["candles"][-1]["time"] == "2026-10-26T00:00:00Z"
    assert body["candles"][-1]["source"] == "SYNTHETIC"
    assert [source["code"] for source in body["sources"]] == ["SYNTHETIC"]
    assert "Synthétique" in body["sources"][0]["licence"]


def test_weeks_and_months_are_built_from_the_five_years(
    history: int, api: TestClient, authorization: AuthorizationHeader
) -> None:
    weeks = api.get(
        "/api/v1/market/instruments/EURUSD/candles",
        params={"timeframe": "W1", "limit": 2000},
        headers=authorization(),
    ).json()["candles"]
    months = api.get(
        "/api/v1/market/instruments/EURUSD/candles",
        params={"timeframe": "MN1", "limit": 2000},
        headers=authorization(),
    ).json()["candles"]

    # Une période par semaine (lundi) et par mois touchés par les 1 260 jours ouvrés : la
    # première et la dernière semaine sont partielles (l'historique finit un lundi).
    days = business_days_before(TODAY, HISTORY_TRADING_DAYS)
    assert len(weeks) == len({day - timedelta(days=day.weekday()) for day in days}) == 253
    assert len(months) == len({(day.year, day.month) for day in days})
    assert {candle["volume"] for candle in weeks} == {0}  # Forex : pas de volume


@pytest.mark.usefixtures("simulated_mode")
def test_live_candles_are_saved_with_their_added_volume_and_shown_after_the_history(
    history: int,
    database_engine: Engine,
    api: TestClient,
    authorization: AuthorizationHeader,
) -> None:
    repository = CandleRepository(database_engine)
    minute = datetime(2026, 10, 27, 14, 0, tzinfo=UTC)
    first = Candle(
        minute, Decimal("91.20"), Decimal("91.40"), Decimal("91.10"), Decimal("91.30"), 25
    )
    later = Candle(
        minute, Decimal("91.20"), Decimal("91.60"), Decimal("91.10"), Decimal("91.55"), 40
    )
    today = Candle(
        datetime(2026, 10, 27, tzinfo=UTC),
        Decimal("91.20"),
        Decimal("91.60"),
        Decimal("91.10"),
        Decimal("91.55"),
        40,
    )

    repository.save_aggregated([("JPM", Timeframe.M1, first, 25)], CandleSeries.LIVE, simulated)
    repository.save_aggregated(
        [("JPM", Timeframe.M1, later, 15), ("JPM", Timeframe.D1, today, 40)],
        CandleSeries.LIVE,
        simulated,
    )

    minutes = api.get(
        "/api/v1/market/instruments/JPM/candles",
        params={"timeframe": "M1"},
        headers=authorization(),
    ).json()
    days = api.get(
        "/api/v1/market/instruments/JPM/candles",
        params={"timeframe": "D1", "limit": 2},
        headers=authorization(),
    ).json()
    assert minutes["candles"] == [
        {
            "time": "2026-10-27T14:00:00Z",
            "open": "91.2",
            "high": "91.6",
            "low": "91.1",
            "close": "91.55",
            "volume": 40,  # 25 + 15
            "source": "SIMULATED",
        }
    ]
    assert [c["time"][:10] for c in days["candles"]] == ["2026-10-26", "2026-10-27"]
    assert [c["source"] for c in days["candles"]] == ["SYNTHETIC", "SIMULATED"]
    assert {source["code"] for source in days["sources"]} == {"SYNTHETIC", "SIMULATED"}


def test_old_live_minutes_are_purged(database_engine: Engine) -> None:
    repository = CandleRepository(database_engine)
    old = datetime(2026, 10, 1, 14, tzinfo=UTC)
    price = Decimal("1.11")
    repository.save_aggregated(
        [("EURUSD", Timeframe.M1, Candle(old, price, price, price, price, 0), 0)],
        CandleSeries.LIVE,
        simulated,
    )

    deleted = repository.purge_live(old + timedelta(days=8))

    assert deleted >= 1
    with database_engine.connect() as connection:
        remaining = connection.execute(
            text("SELECT count(*) FROM candles WHERE symbol = 'EURUSD' AND open_time = :old"),
            {"old": old},
        ).scalar_one()
    assert remaining == 0


def test_candle_errors_are_problems(api: TestClient, authorization: AuthorizationHeader) -> None:
    unknown = api.get("/api/v1/market/instruments/ZZZ/candles", headers=authorization())
    bad_timeframe = api.get(
        "/api/v1/market/instruments/KO/candles", params={"timeframe": "H4"}, headers=authorization()
    )
    too_many = api.get(
        "/api/v1/market/instruments/KO/candles", params={"limit": 5000}, headers=authorization()
    )
    forbidden = api.get(
        "/api/v1/market/instruments/KO/candles", headers=authorization("academy:learn")
    )

    assert unknown.status_code == 404
    assert bad_timeframe.status_code == 400
    assert bad_timeframe.json()["errors"][0]["field"] == "timeframe"
    assert too_many.status_code == 400
    assert forbidden.status_code == 403


@pytest.mark.usefixtures("simulated_mode")
def test_closes_read_together_are_those_of_each_daily_chart(
    history: int, database_engine: Engine, engine_days: CandleRepository
) -> None:
    # Le 26/10 existe en historique et en direct : la journée du moteur l'emporte, comme au graphe
    engine_days.save_aggregated(
        [
            ("KO", Timeframe.D1, daily_candle(date(2026, 10, 26), "70.10"), 0),
            ("KO", Timeframe.D1, daily_candle(date(2026, 10, 27), "70.40"), 0),
        ],
        CandleSeries.LIVE,
        simulated,
    )
    service = candle_service(database_engine)

    together = service.daily_closes(["KO", "EURUSD", "SPX"], 400)

    assert_closes_match_the_charts(service, ["KO", "EURUSD", "SPX"])
    assert len(together.closes["KO"]) == 400
    assert together.closes["KO"][date(2026, 10, 26)] == 70.10
    assert max(together.closes["KO"]) == date(2026, 10, 27)
    assert {source.code for source in together.sources} == {"SYNTHETIC", "SIMULATED"}


@pytest.mark.usefixtures("replay_mode")
def test_closes_read_together_stop_the_history_at_the_replay_start(
    history: int, database_engine: Engine, engine_days: CandleRepository
) -> None:
    engine_days.save_aggregated(
        [("EURUSD", Timeframe.D1, daily_candle(date(2026, 6, 1), "1.1500"), 0)],
        CandleSeries.REPLAY,
        lambda symbol: "HISTORICAL_REPLAY",
    )
    service = candle_service(database_engine)

    closes = service.daily_closes(["EURUSD", "KO"], 400).closes

    assert_closes_match_the_charts(service, ["EURUSD", "KO"])
    assert max(closes["KO"]) == date(2026, 5, 29)  # vendredi, veille du départ du rejeu
    assert max(closes["EURUSD"]) == date(2026, 6, 1)
    assert closes["EURUSD"][date(2026, 6, 1)] == 1.15


def test_closes_of_an_unknown_instrument_are_refused(history: int, database_engine: Engine) -> None:
    with pytest.raises(InstrumentNotFoundError):
        candle_service(database_engine).daily_closes(["KO", "NOPE"], 400)


def test_history_creation_reports_its_progress_instrument_by_instrument(
    database_engine: Engine, history: int
) -> None:
    # Le fil des prix bat son cœur pendant une longue création (base neuve, ADR-016 D11) ;
    # l'historique recréé est le même, sa graine dépend du symbole
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM candles WHERE series = 'HISTORICAL' AND symbol IN ('KO', 'AIR')")
        )
        connection.execute(text("DELETE FROM history_ranges WHERE symbol IN ('KO', 'AIR')"))
    progress: list[int] = []

    assert ensure_history(database_engine, TODAY, lambda: progress.append(1)) == 2
    assert len(progress) == 2


def test_the_stored_history_ranges_are_those_of_the_history_itself(
    database_engine: Engine, history: int
) -> None:
    # Tenues à jour à l'écriture (migration 0027) : aucune lecture des bougies pour les obtenir
    with database_engine.connect() as connection:
        rows = connection.execute(
            text(
                """
                SELECT symbol, min(open_time)::date AS first_day, max(open_time)::date AS last_day,
                       min(source) AS source
                FROM candles WHERE timeframe = 'D1' AND series = 'HISTORICAL'
                GROUP BY symbol
                """
            )
        ).mappings()
        history_itself = {
            row["symbol"]: (row["first_day"], row["last_day"], row["source"]) for row in rows
        }

    stored = {
        symbol: (item.first_day, item.last_day, item.source)
        for symbol, item in CandleRepository(database_engine).history_ranges().items()
    }

    assert stored == history_itself


def test_replacing_a_history_moves_its_bounds_then_removing_it_drops_them(
    database_engine: Engine, history: int
) -> None:
    repository = CandleRepository(database_engine)
    days = business_days_before(TODAY, 3)
    candles = [
        Candle(
            open_time=datetime(day.year, day.month, day.day, tzinfo=UTC),
            open=Decimal("10"),
            high=Decimal("11"),
            low=Decimal("9"),
            close=Decimal("10.5"),
            volume=100,
        )
        for day in days
    ]
    try:
        repository.replace_history("AIR", candles, "YAHOO_FINANCE")
        replaced = repository.history_ranges()["AIR"]
        assert (replaced.first_day, replaced.last_day) == (days[0], days[-1])
        assert replaced.source == "YAHOO_FINANCE"
        assert not replaced.is_synthetic

        repository.replace_history("AIR", [], "SYNTHETIC")
        assert "AIR" not in repository.history_ranges()
    finally:
        # L'historique synthétique de départ, pour les tests suivants
        repository.replace_history("AIR", [], "SYNTHETIC")
        ensure_history(database_engine, TODAY)
