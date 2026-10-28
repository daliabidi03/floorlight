"""Fil des prix, tick par tick : séances, arrondi au pas, reprise après un redémarrage."""

from datetime import UTC, datetime, time
from decimal import Decimal
from zoneinfo import ZoneInfo

import numpy as np

from app.domain.candles import Timeframe
from app.domain.engine_settings import EngineSettings, MarketMode
from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.market_simulator import DiffusionModel, MarketSimulator, SimulatedInstrument
from app.domain.quote import DataSource, Quote, SessionStatistics
from app.domain.trading_session import SessionWindow, WeeklySchedule, WeeklyTime
from app.services.price_feed import PriceFeed


def weekdays(opens: str, closes: str) -> tuple[SessionWindow, ...]:
    return tuple(
        SessionWindow(WeeklyTime.parse(f"{day} {opens}"), WeeklyTime.parse(f"{day} {closes}"))
        for day in ("MON", "TUE", "WED", "THU", "FRI")
    )


NYSE = Market(
    "NYSE", "NYSE", WeeklySchedule(ZoneInfo("America/New_York"), weekdays("09:30", "16:00"))
)
FOREX = Market(
    "FOREX",
    "Forex",
    WeeklySchedule(
        ZoneInfo("America/New_York"),
        (SessionWindow(WeeklyTime.parse("SUN 17:00"), WeeklyTime.parse("FRI 17:00")),),
        time(17),  # la journée de bourse commence à 17:00 à New York
    ),
)
COCA_COLA = Instrument(
    "KO", "Coca-Cola", AssetClass.EQUITY, "NYSE", "USD", Decimal("0.01"), Decimal(1), "Action"
)
EURO_DOLLAR = Instrument(
    "EURUSD", "EUR/USD", AssetClass.FOREX, "FOREX", "USD", Decimal("0.00001"), Decimal(1), "Paire"
)
SETTINGS = EngineSettings(
    mode=MarketMode.SIMULATED,
    tick_interval_ms=1000,
    is_session_schedule_enforced=True,
    replay_speed=60,
    replay_start_date=None,
    version=1,
    updated_at=datetime(2026, 10, 27, tzinfo=UTC),
)
# Mardi 27/10/2026 : 14:00 UTC = 10:00 à New York (séance) ; 21:00 UTC = 17:00 (NYSE fermé).
TUESDAY_SESSION = datetime(2026, 10, 27, 14, tzinfo=UTC)
TUESDAY_EVENING = datetime(2026, 10, 27, 21, tzinfo=UTC)
WEDNESDAY_SESSION = datetime(2026, 10, 28, 14, tzinfo=UTC)


def build_feed(
    latest_quotes: dict[str, Quote] | None = None, session_hours: bool | None = None
) -> PriceFeed:
    simulator = MarketSimulator(
        instruments=[
            SimulatedInstrument("KO", DiffusionModel(0.06, 0.19), 5_896_800.0),
            SimulatedInstrument("EURUSD", DiffusionModel(0.0, 0.06), 21_772_800.0),
        ],
        curves=[],
        curve_states={},
        drivers=["KO", "EURUSD"],
        correlation=np.eye(2),
        prices={"KO": 91.18, "EURUSD": 1.113},
        random=np.random.default_rng(3),
    )
    return PriceFeed(
        simulator=simulator,
        instruments=[COCA_COLA, EURO_DOLLAR],
        markets={"NYSE": NYSE, "FOREX": FOREX},
        settings=SETTINGS,
        latest_quotes=latest_quotes or {},
        average_daily_volumes={"KO": 16_772_377, "EURUSD": 0},
        random=np.random.default_rng(4),
        is_session_schedule_enforced=session_hours,
    )


def test_open_instruments_get_a_quote_rounded_to_their_tick() -> None:
    quotes = {quote.symbol: quote for quote in build_feed().tick(TUESDAY_SESSION)}

    assert set(quotes) == {"KO", "EURUSD"}
    coca_cola = quotes["KO"]
    assert coca_cola.price == coca_cola.price.quantize(Decimal("0.01"))
    assert abs(coca_cola.price - Decimal("91.18")) < Decimal("0.10")
    assert quotes["EURUSD"].price.as_tuple().exponent == -5
    assert coca_cola.sequence == 1
    assert coca_cola.source is DataSource.SIMULATED
    assert coca_cola.session.volume > 0
    assert quotes["EURUSD"].session.volume == 0  # pas de volume centralisé sur le Forex


def test_a_closed_market_publishes_nothing() -> None:
    quotes = build_feed().tick(TUESDAY_EVENING)

    assert [quote.symbol for quote in quotes] == ["EURUSD"]


def test_session_statistics_follow_the_ticks_of_the_session() -> None:
    feed = build_feed()
    first = next(q for q in feed.tick(TUESDAY_SESSION) if q.symbol == "KO")
    prices = [first.price]
    later = first
    for second in range(1, 30):
        tick_time = TUESDAY_SESSION.replace(second=second)
        later = next(q for q in feed.tick(tick_time) if q.symbol == "KO")
        prices.append(later.price)

    assert later.session.open == first.price
    assert later.session.high == max(prices)
    assert later.session.low == min(prices)
    assert later.session.previous_close == first.price  # premier lancement : pas de clôture connue
    assert later.sequence == 30


def test_a_new_session_starts_from_the_previous_close() -> None:
    feed = build_feed()
    tuesday_last = next(q for q in feed.tick(TUESDAY_SESSION) if q.symbol == "KO")

    wednesday_first = next(q for q in feed.tick(WEDNESDAY_SESSION) if q.symbol == "KO")

    assert wednesday_first.session.previous_close == tuesday_last.price
    assert wednesday_first.session.open == wednesday_first.price
    assert wednesday_first.sequence == tuesday_last.sequence + 1


def test_after_a_restart_the_session_and_the_sequence_resume() -> None:
    before_restart = Quote(
        symbol="KO",
        price=Decimal("91.40"),
        session=SessionStatistics(
            previous_close=Decimal("90.95"),
            open=Decimal("91.00"),
            high=Decimal("95.00"),
            low=Decimal("90.50"),
            volume=1_000,
        ),
        sequence=500,
        generated_at=TUESDAY_SESSION.replace(hour=13, minute=45),  # même séance (ouverte à 13:30)
        source=DataSource.SIMULATED,
    )

    resumed = next(
        q for q in build_feed({"KO": before_restart}).tick(TUESDAY_SESSION) if q.symbol == "KO"
    )

    assert resumed.sequence == 501
    assert resumed.session.previous_close == Decimal("90.95")
    assert resumed.session.open == Decimal("91.00")
    assert resumed.session.high == Decimal("95.00")
    assert resumed.session.volume > 1_000


def test_the_configuration_can_ignore_session_hours() -> None:
    feed = build_feed(session_hours=False)

    quotes = feed.tick(TUESDAY_EVENING)

    assert {quote.symbol for quote in quotes} == {"KO", "EURUSD"}
    assert feed.status(TUESDAY_EVENING).to_message()["isSessionScheduleEnforced"] is False


def test_the_status_describes_the_mode_and_the_heartbeat() -> None:
    assert build_feed().status(TUESDAY_SESSION).to_message() == {
        "schemaVersion": 1,
        "mode": "SIMULATED",
        "source": "SIMULATED",
        "isSessionScheduleEnforced": True,
        "tickIntervalMs": 1000,
        "settingsVersion": 1,
        "heartbeatAt": "2026-10-27T14:00:00Z",
        "replay": None,  # pas de passé rejoué en mode Simulé
        "realDelayed": None,  # ni fournisseur de cotations réelles
    }


def test_at_start_every_instrument_gets_a_last_known_price_even_when_closed() -> None:
    feed = build_feed()

    initial = {quote.symbol: quote for quote in feed.initial_quotes(TUESDAY_EVENING)}

    assert set(initial) == {"KO", "EURUSD"}
    assert initial["KO"].price == Decimal("91.18")
    assert initial["KO"].sequence == 0
    assert initial["KO"].session.previous_close == Decimal("91.18")
    # Le premier tick du Forex (ouvert) suit cette cotation initiale
    tick = next(q for q in feed.tick(TUESDAY_EVENING) if q.symbol == "EURUSD")
    assert tick.sequence == 1


def test_an_instrument_already_published_keeps_its_last_quote() -> None:
    known = Quote(
        symbol="KO",
        price=Decimal("92.00"),
        session=SessionStatistics.opening(Decimal("91.50"), Decimal("92.00"), 10),
        sequence=77,
        generated_at=TUESDAY_SESSION,
        source=DataSource.SIMULATED,
    )

    initial = build_feed({"KO": known}).initial_quotes(TUESDAY_EVENING)

    assert [quote.symbol for quote in initial] == ["EURUSD"]


def test_ticks_feed_the_candles_of_their_minute_hour_and_day() -> None:
    feed = build_feed()
    first = next(q for q in feed.tick(TUESDAY_SESSION) if q.symbol == "KO")
    second = next(q for q in feed.tick(TUESDAY_SESSION.replace(second=30)) if q.symbol == "KO")

    candles = {
        timeframe: candle
        for symbol, timeframe, candle, _ in feed.pending_candles()
        if symbol == "KO"
    }

    minute = candles[Timeframe.M1]
    assert minute.open_time == TUESDAY_SESSION
    assert (minute.open, minute.close) == (first.price, second.price)
    assert minute.high == max(first.price, second.price)
    assert minute.volume == second.session.volume
    assert candles[Timeframe.D1].open_time == datetime(2026, 10, 27, tzinfo=UTC)
    # Forex : 10:00 à New York, avant 17:00 : encore la journée du mardi 27/10.
    forex_day = next(
        c for s, tf, c, _ in feed.pending_candles() if s == "EURUSD" and tf is Timeframe.D1
    )
    assert forex_day.open_time == datetime(2026, 10, 27, tzinfo=UTC)
