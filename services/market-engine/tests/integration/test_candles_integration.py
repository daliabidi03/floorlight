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
from app.services.history_service import HISTORY_TRADING_DAYS, ensure_history
from app.services.simulation_repository import SimulationRepository

AuthorizationHeader = Callable[..., dict[str, str]]
TODAY = date(2026, 10, 27)


def simulated(symbol: str) -> str:
    """Source des bougies du fil simulé, quel que soit l'instrument."""
    return "SIMULATED"


@pytest.fixture
def simulated_mode(database_engine: Engine) -> Iterator[None]:
    """Mode Simulé le temps du test : le graphique montre alors la série du fil simulé (LIVE)."""
    with database_engine.begin() as connection:
        original = connection.execute(text("SELECT mode FROM engine_settings")).scalar_one()
        connection.execute(text("UPDATE engine_settings SET mode = 'SIMULATED'"))
    yield
    with database_engine.begin() as connection:
        connection.execute(text("UPDATE engine_settings SET mode = :mode"), {"mode": original})


@pytest.fixture(scope="module")
def history(database_engine: Engine) -> int:
    """Historique synthétique de tous les instruments (une seule fois pour ce module), créé ici
    même si un autre module de tests l'a déjà créé : le résultat ne dépend pas de l'ordre."""
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM candles WHERE series = 'HISTORICAL'"))
    return ensure_history(database_engine, TODAY)


def test_every_instrument_gets_five_years_of_synthetic_history(
    history: int, database_engine: Engine
) -> None:
    ranges = CandleRepository(database_engine).history_ranges()
    reference = SimulationRepository(database_engine).reference_prices()
    last_close = CandleRepository(database_engine).load(
        "KO", Timeframe.D1, [CandleSeries.HISTORICAL], 1
    )

    assert history == 62
    assert len(ranges) == 62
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
