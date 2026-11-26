"""Mode Réel différé sur une vraie base et un vrai Redis : état publié, bougies réelles à part."""

import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, text

from app.domain.candles import CandleSeries
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history
from app.services.market_data_provider import ProviderQuote, ProviderUnavailableError
from app.services.price_feed_builder import build_price_feed
from app.services.quote_channels import STATUS_KEY
from app.services.real_delayed_feed import RealDelayedFeed, poll_provider_once, simulated_settings
from app.services.simulation_repository import SimulationRepository

AuthorizationHeader = Callable[..., dict[str, str]]
NOW = datetime(2026, 10, 27, 14, 0, tzinfo=UTC)
KO_QUOTE = ProviderQuote(
    price=Decimal("91.18"),
    previous_close=Decimal("92.70"),
    open=Decimal("92.10"),
    high=Decimal("92.95"),
    low=Decimal("90.81"),
    volume=1_000_000,
    quoted_at=datetime(2026, 10, 27, 13, 45, tzinfo=UTC),
)


class AnsweringProvider:
    def __init__(self, *answers: ProviderQuote | Exception) -> None:
        self.answers = list(answers)

    def latest_quote(self, ticker: str) -> ProviderQuote:
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


YAHOO = QuoteProvider.YAHOO_FINANCE
KO_ROUTE = QuoteRoute(YAHOO, "KO", None)


@pytest.fixture
def real_delayed_mode(database_engine: Engine) -> Iterator[None]:
    ensure_history(database_engine, date(2026, 10, 27))
    with database_engine.begin() as connection:
        original = connection.execute(text("SELECT mode FROM engine_settings")).scalar_one()
        connection.execute(text("UPDATE engine_settings SET mode = 'REAL_DELAYED'"))
    yield
    with database_engine.begin() as connection:
        connection.execute(text("UPDATE engine_settings SET mode = :mode"), {"mode": original})
        connection.execute(text("DELETE FROM candles WHERE series = 'REAL'"))


def real_feed(database_engine: Engine) -> RealDelayedFeed:
    settings = SimulationRepository(database_engine).engine_settings()
    simulated = build_price_feed(
        database_engine, simulated_settings(settings), {}, NOW, seed=7, session_hours_override=False
    )
    return RealDelayedFeed(simulated, {"KO": KO_ROUTE}, settings)


@pytest.mark.usefixtures("real_delayed_mode")
def test_the_status_route_names_the_interrupted_provider_and_stays_real_delayed(
    api: TestClient,
    authorization: AuthorizationHeader,
    database_engine: Engine,
    redis_client: Redis,
) -> None:
    feed = real_feed(database_engine)
    provider = AnsweringProvider(KO_QUOTE, *[ProviderUnavailableError("panne")] * 3)
    for second in (0, 4, 8, 12):
        poll_provider_once(feed, YAHOO, provider, NOW + timedelta(seconds=second))
    redis_client.set(STATUS_KEY, json.dumps(feed.status(NOW + timedelta(seconds=13)).to_message()))

    body = api.get("/api/v1/market/status", headers=authorization()).json()

    # EXT-56 : ses instruments gardent leur dernier vrai cours (« fil interrompu »)
    assert (body["mode"], body["source"]) == ("REAL_DELAYED", "REAL_DELAYED")
    assert body["realDelayed"] == {
        "providers": [
            {
                "provider": "YAHOO_FINANCE",
                "name": "Yahoo Finance",
                "lastSuccessAt": "2026-10-27T14:00:00Z",
                "fallbackReason": "UNAVAILABLE",
                "fallbackSince": "2026-10-27T14:00:12Z",
                "retryAt": "2026-10-27T14:05:12Z",
                "instruments": 1,
                # Aucun tick encore : aucun vrai cours publié
                "realPrices": 0,
                "notFound": [],
            }
        ]
    }


@pytest.mark.usefixtures("real_delayed_mode")
def test_the_chart_shows_real_candles_and_never_the_simulated_ones(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine
) -> None:
    feed = real_feed(database_engine)
    poll_provider_once(feed, YAHOO, AnsweringProvider(KO_QUOTE), NOW)
    feed.tick(NOW + timedelta(seconds=1))
    for second in range(2, 30):  # le fil simulé interne tourne aussi : ses bougies sont oubliées
        feed.tick(NOW + timedelta(seconds=second))
    candles = CandleRepository(database_engine)
    candles.save_aggregated(feed.pending_candles(), CandleSeries.REAL, feed.candle_source)

    body = api.get(
        "/api/v1/market/instruments/KO/candles",
        params={"timeframe": "M1", "limit": 50},
        headers=authorization(),
    ).json()

    assert [(c["time"], c["close"], c["source"]) for c in body["candles"]] == [
        ("2026-10-27T13:45:00Z", "91.18", "REAL_DELAYED")
    ]
    # La source de cet instrument, pas celle du mode entier (EXT-242, V-46) : Yahoo Finance avec la
    # page de son symbole, sans la BCT, et la date de sa dernière séance dans le graphique
    sources = {source["code"]: source for source in body["sources"]}
    assert "REAL_DELAYED" not in sources
    assert sources["YAHOO_FINANCE"]["name"] == "Yahoo Finance"
    assert sources["YAHOO_FINANCE"]["url"] == "https://finance.yahoo.com/quote/KO"
    assert sources["YAHOO_FINANCE"]["lastSession"] == "2026-10-27"


@pytest.mark.usefixtures("real_delayed_mode")
def test_a_bond_chart_stays_simulated_and_says_so(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine
) -> None:
    feed = real_feed(database_engine)
    for second in range(30):
        feed.tick(NOW + timedelta(seconds=second))
    candles = CandleRepository(database_engine)
    candles.save_aggregated(feed.pending_candles(), CandleSeries.REAL, feed.candle_source)

    body = api.get(
        "/api/v1/market/instruments/UST-2028/candles",
        params={"timeframe": "M1", "limit": 50},
        headers=authorization(),
    ).json()

    assert body["candles"] != []
    assert {c["source"] for c in body["candles"]} == {"SIMULATED"}
    assert [source["code"] for source in body["sources"]] == ["SIMULATED"]


@pytest.mark.usefixtures("real_delayed_mode")
def test_old_real_minute_candles_are_purged_like_simulated_ones(database_engine: Engine) -> None:
    feed = real_feed(database_engine)
    poll_provider_once(feed, YAHOO, AnsweringProvider(KO_QUOTE), NOW)
    feed.tick(NOW + timedelta(seconds=1))
    candles = CandleRepository(database_engine)
    candles.save_aggregated(feed.pending_candles(), CandleSeries.REAL, feed.candle_source)

    deleted = candles.purge_live(NOW + timedelta(days=8))

    with database_engine.connect() as connection:
        kept = connection.execute(
            text(
                "SELECT timeframe FROM candles WHERE series = 'REAL' AND symbol = 'KO'"
                " ORDER BY timeframe"
            )
        ).scalars()
        assert list(kept) == ["D1", "H1", "M5"]
    assert deleted >= 1


def test_without_redis_the_last_real_price_comes_from_the_last_real_day(
    database_engine: Engine,
) -> None:
    """EXT-56 : la clé `quote:real:*` absente, le dernier vrai cours vient de la base (journée
    réelle du fil ou historique de Yahoo), daté par la dernière minute réelle ; jamais une bougie
    simulée."""
    rows = [
        ("D1", "HISTORICAL", "2026-10-29T00:00:00Z", "90.10", "90.50", "YAHOO_FINANCE"),
        ("D1", "HISTORICAL", "2026-10-30T00:00:00Z", "90.50", "91.20", "YAHOO_FINANCE"),
        ("M1", "REAL", "2026-10-30T14:00:00Z", "91.20", "91.20", "REAL_DELAYED"),
        # Plus récente, mais simulée : ignorée
        ("M1", "REAL", "2026-10-30T15:00:00Z", "95.00", "95.00", "SIMULATED"),
    ]
    insert = text(
        "INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close,"
        " volume, source) VALUES ('KO', :timeframe, :series, :at, :open, :high, :low, :close,"
        " 100, :source)"
    )
    with database_engine.begin() as connection:
        for timeframe, series, at, open_, close, source in rows:
            low, high = sorted((Decimal(open_), Decimal(close)))
            connection.execute(
                insert,
                {
                    "timeframe": timeframe,
                    "series": series,
                    "at": datetime.fromisoformat(at),
                    "open": open_,
                    "high": high,
                    "low": low,
                    "close": close,
                    "source": source,
                },
            )
    try:
        quotes = CandleRepository(database_engine).last_real_quotes(["KO", "TUNINDEX"], NOW)
    finally:
        with database_engine.begin() as connection:
            connection.execute(
                text("DELETE FROM candles WHERE symbol = 'KO' AND open_time >= '2026-10-29'")
            )

    coca_cola = quotes["KO"]
    assert coca_cola.price == Decimal("91.20")
    assert coca_cola.session.previous_close == Decimal("90.50")
    assert coca_cola.quoted_at == datetime(2026, 10, 30, 14, 0, tzinfo=UTC)
    assert coca_cola.source.value == "REAL_DELAYED"
    assert "TUNINDEX" not in quotes
