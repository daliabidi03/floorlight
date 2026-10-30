"""Fil du mode Rejeu historique, tick par tick, avec une horloge réelle fixée."""

from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

from app.domain.candles import Candle, Timeframe
from app.domain.engine_settings import MarketMode
from app.domain.quote import DataSource
from app.domain.replay import ReplayClock
from app.services.candle_repository import HistoryRange
from app.services.engine_settings_service import replay_bounds_of
from app.services.replay_feed import HistoryWindows, ReplayFeed
from app.services.replay_feed_builder import replay_start
from tests.test_price_feed import COCA_COLA, EURO_DOLLAR, FOREX, NYSE, SETTINGS

REAL_NOW = datetime(2026, 10, 28, 10, tzinfo=UTC)
REPLAY_SETTINGS = replace(
    SETTINGS,
    mode=MarketMode.HISTORICAL_REPLAY,
    replay_speed=60,
    replay_start_date=date(2026, 10, 23),
)


def day(
    year: int, month: int, number: int, prices: tuple[str, str, str, str], volume: int
) -> Candle:
    open_price, high, low, close = (Decimal(price) for price in prices)
    return Candle(datetime(year, month, number, tzinfo=UTC), open_price, high, low, close, volume)


HISTORY = {
    "KO": {
        date(2026, 10, 22): day(2026, 10, 22, ("90.10", "91.20", "89.80", "91.00"), 12_000_000),
        date(2026, 10, 23): day(2026, 10, 23, ("91.00", "91.60", "90.40", "90.70"), 10_000_000),
        date(2026, 10, 26): day(2026, 10, 26, ("90.70", "91.40", "90.50", "91.18"), 13_000_000),
    },
    "EURUSD": {
        date(2026, 10, 23): day(2026, 10, 23, ("1.11500", "1.11800", "1.11100", "1.11200"), 0),
        date(2026, 10, 26): day(2026, 10, 26, ("1.11200", "1.11400", "1.10900", "1.11300"), 0),
    },
}


def build_feed(start: datetime) -> ReplayFeed:
    return ReplayFeed(
        instruments=[COCA_COLA, EURO_DOLLAR],
        markets={"NYSE": NYSE, "FOREX": FOREX},
        settings=REPLAY_SETTINGS,
        history=HISTORY,
        clock=ReplayClock(start, REAL_NOW, speed=60),
    )


def test_a_closed_market_starts_at_its_last_real_close() -> None:
    # Lundi 26/10 00:00 UTC : New York est fermé, le Forex est en séance (dimanche 20:00 à New York)
    feed = build_feed(datetime(2026, 10, 26, tzinfo=UTC))

    initial = {quote.symbol: quote for quote in feed.initial_quotes(REAL_NOW)}

    assert initial["KO"].price == Decimal("90.70")  # clôture du vendredi 23/10
    assert initial["KO"].source is DataSource.HISTORICAL_REPLAY
    assert Decimal("1.10900") <= initial["EURUSD"].price <= Decimal("1.11400")


def test_the_virtual_clock_moves_speed_times_faster() -> None:
    feed = build_feed(datetime(2026, 10, 26, 14, tzinfo=UTC))

    feed.tick(REAL_NOW + timedelta(seconds=10))

    assert feed.simulated_at == datetime(2026, 10, 26, 14, 10, tzinfo=UTC)  # 10 s x 60


def test_mid_session_the_price_follows_the_real_day_with_its_statistics() -> None:
    # 16:45 UTC : la moitié de la séance de New York (13:30 → 20:00 UTC)
    feed = build_feed(datetime(2026, 10, 26, 16, 45, tzinfo=UTC))

    coca_cola = next(quote for quote in feed.tick(REAL_NOW) if quote.symbol == "KO")

    assert Decimal("90.50") <= coca_cola.price <= Decimal("91.40")
    assert coca_cola.session.previous_close == Decimal("90.70")  # clôture du 23/10
    assert coca_cola.session.open == Decimal("90.70")
    assert coca_cola.session.volume == 6_500_000  # la moitié du volume de la journée
    assert Decimal("90.50") <= coca_cola.session.low <= coca_cola.price <= coca_cola.session.high


def test_the_day_ends_exactly_on_its_real_close() -> None:
    feed = build_feed(datetime(2026, 10, 26, 19, 59, 59, tzinfo=UTC))

    feed.tick(REAL_NOW)
    closing = next(
        quote for quote in feed.tick(REAL_NOW + timedelta(seconds=0.1)) if quote.symbol == "KO"
    )

    assert closing.price == Decimal("91.18")


def test_the_weekend_is_skipped_to_the_sunday_forex_opening() -> None:
    feed = build_feed(datetime(2026, 10, 24, 12, tzinfo=UTC))  # samedi

    feed.tick(REAL_NOW)

    # Dimanche 25/10, 17:00 à New York (heure d'été, UTC-4) = 21:00 UTC
    assert feed.simulated_at == datetime(2026, 10, 25, 21, tzinfo=UTC)


def test_the_replay_stops_at_the_end_of_the_history() -> None:
    feed = build_feed(datetime(2026, 10, 26, 19, tzinfo=UTC))

    feed.tick(REAL_NOW + timedelta(hours=10))  # bien après la dernière journée
    status = feed.status(REAL_NOW).to_message()

    assert feed.tick(REAL_NOW + timedelta(hours=11)) == []
    assert status["mode"] == "HISTORICAL_REPLAY"
    assert status["source"] == "HISTORICAL_REPLAY"
    # Dernière journée de Coca-Cola, le 26/10 : elle finit à minuit à New York (04:00 UTC)
    assert status["replay"] == {
        "simulatedAt": "2026-10-27T04:00:00Z",
        "speed": 60,
        "startDate": "2026-10-23",
        "isFinished": True,
    }


def test_a_session_ending_between_two_ticks_publishes_its_real_close() -> None:
    # À grande vitesse, un pas couvre plusieurs minutes : 19:45 puis 20:05 UTC (fermeture à 20:00)
    feed = build_feed(datetime(2026, 10, 26, 19, 45, tzinfo=UTC))
    feed.tick(REAL_NOW)

    after_close = feed.tick(REAL_NOW + timedelta(seconds=20))  # +20 minutes virtuelles

    closing = next(quote for quote in after_close if quote.symbol == "KO")
    assert closing.price == Decimal("91.18")
    assert closing.quoted_at == datetime(2026, 10, 26, 19, 59, 59, tzinfo=UTC)
    assert closing.session.volume == 13_000_000
    assert closing.session.high == Decimal("91.40")
    assert [quote.symbol for quote in feed.tick(REAL_NOW + timedelta(seconds=21))] == ["EURUSD"]


def test_before_the_bell_the_last_price_is_the_previous_close_never_the_coming_open() -> None:
    # Lundi 26/10 12:00 UTC = 08:00 à New York : la séance du jour n'a pas commencé
    feed = build_feed(datetime(2026, 10, 26, 12, tzinfo=UTC))

    initial = {quote.symbol: quote for quote in feed.initial_quotes(REAL_NOW)}

    assert initial["KO"].price == Decimal("90.70")  # clôture du vendredi 23/10


def test_after_the_bell_the_last_price_is_the_close_of_the_day() -> None:
    # Lundi 26/10 22:00 UTC = 18:00 à New York : séance finie
    feed = build_feed(datetime(2026, 10, 26, 22, tzinfo=UTC))

    initial = {quote.symbol: quote for quote in feed.initial_quotes(REAL_NOW)}

    assert initial["KO"].price == Decimal("91.18")


def test_candles_are_dated_in_the_replayed_past() -> None:
    feed = build_feed(datetime(2026, 10, 26, 16, 45, tzinfo=UTC))

    feed.tick(REAL_NOW)

    minutes = {
        symbol: candle
        for symbol, timeframe, candle, _ in feed.pending_candles()
        if timeframe is Timeframe.M1
    }
    assert minutes["KO"].open_time == datetime(2026, 10, 26, 16, 45, tzinfo=UTC)
    assert feed.candle_source("KO") == "HISTORICAL_REPLAY"


def test_a_replayed_price_is_quoted_at_its_replayed_moment_and_published_now() -> None:
    feed = build_feed(datetime(2026, 10, 26, 16, 45, tzinfo=UTC))

    coca_cola = next(quote for quote in feed.tick(REAL_NOW) if quote.symbol == "KO")

    # L'instant rejoué date la bougie en cours dans le navigateur ; l'heure réelle ordonne
    assert coca_cola.quoted_at == datetime(2026, 10, 26, 16, 45, tzinfo=UTC)
    assert coca_cola.generated_at == REAL_NOW


def test_a_closed_market_is_quoted_at_the_last_second_of_its_last_session() -> None:
    before_the_bell = build_feed(datetime(2026, 10, 26, 12, tzinfo=UTC))
    after_the_bell = build_feed(datetime(2026, 10, 26, 22, tzinfo=UTC))

    friday = next(q for q in before_the_bell.initial_quotes(REAL_NOW) if q.symbol == "KO")
    monday = next(q for q in after_the_bell.initial_quotes(REAL_NOW) if q.symbol == "KO")

    # New York ferme à 20:00 UTC (16:00 à New York, heure d'été jusqu'au 1er novembre)
    assert friday.quoted_at == datetime(2026, 10, 23, 19, 59, 59, tzinfo=UTC)
    assert monday.quoted_at == datetime(2026, 10, 26, 19, 59, 59, tzinfo=UTC)


def test_days_before_the_start_date_are_history_not_replayed() -> None:
    # Départ le 23/10 ; jeudi 22/10 à 18:00 UTC, New York est en séance, mais c'est avant le départ
    feed = build_feed(datetime(2026, 10, 22, 18, tzinfo=UTC))

    assert [quote.symbol for quote in feed.tick(REAL_NOW)] == []


def test_a_replay_starts_at_the_first_trading_day_of_its_start_date() -> None:
    # Forex : journée du lundi 26/10 ouverte dimanche 25/10 à 17:00 à New York = 21:00 UTC,
    # avant minuit à New York (04:00 UTC le 26/10)
    start = replay_start([NYSE, FOREX], date(2026, 10, 26))

    assert start == datetime(2026, 10, 25, 21, tzinfo=UTC)


def test_from_the_first_possible_start_every_instrument_has_a_replayed_price() -> None:
    # Coca-Cola n'a d'historique qu'à partir du 23/10 : partir ce jour-là le laisserait sans
    # prix avant l'ouverture, et le dernier prix d'un autre mode resterait affiché (défaut
    # constaté pendant le rituel de fin de phase). Le premier départ possible est le lendemain.
    history = {"KO": {d: c for d, c in HISTORY["KO"].items() if d >= date(2026, 10, 23)}}
    history["EURUSD"] = HISTORY["EURUSD"]
    ranges = [
        HistoryRange(symbol, min(days), max(days), "YAHOO_FINANCE")
        for symbol, days in history.items()
    ]
    first_day = replay_bounds_of(ranges).first_day
    assert first_day is not None
    start = replay_start([NYSE, FOREX], first_day)
    feed = ReplayFeed(
        instruments=[COCA_COLA, EURO_DOLLAR],
        markets={"NYSE": NYSE, "FOREX": FOREX},
        settings=replace(REPLAY_SETTINGS, replay_start_date=first_day),
        history=history,
        clock=ReplayClock(start, REAL_NOW, speed=60),
    )

    initial = {quote.symbol for quote in feed.initial_quotes(REAL_NOW)}

    assert initial == {"KO", "EURUSD"}


def test_history_is_read_window_by_window_and_old_days_are_forgotten() -> None:
    # Deux mois de séances de Coca-Cola, servis par fenêtres comme le ferait la base (ADR-016 D11)
    store: dict[date, Candle] = {}
    current = date(2026, 8, 3)
    while current <= date(2026, 10, 23):
        if current.weekday() < 5:
            store[current] = day(
                current.year, current.month, current.day, ("90", "91", "89", "90.5"), 1_000
            )
        current += timedelta(days=1)
    asked: list[tuple[date, date]] = []

    def load(first: date, last: date) -> dict[str, dict[date, Candle]]:
        asked.append((first, last))
        return {"KO": {key: value for key, value in store.items() if first <= key <= last}}

    start = datetime(2026, 8, 3, 14, tzinfo=UTC)
    loaded_until = date(2026, 9, 2)
    feed = ReplayFeed(
        instruments=[COCA_COLA],
        markets={"NYSE": NYSE},
        settings=replace(REPLAY_SETTINGS, replay_start_date=date(2026, 8, 3)),
        history=load(date(2026, 7, 20), loaded_until),
        clock=ReplayClock(start, REAL_NOW, speed=60),
        windows=HistoryWindows(load=load, loaded_until=loaded_until, last_days={"KO": max(store)}),
    )
    asked.clear()

    # 40 jours rejoués (16 heures réelles, 60 fois plus vite) : la fenêtre suivante a été lue
    feed.tick(REAL_NOW + timedelta(hours=16))

    assert asked == [(date(2026, 9, 3), date(2026, 10, 2))]
    assert date(2026, 9, 25) in feed.history["KO"]
    # Les journées rejouées depuis plus de 14 jours ne restent pas en mémoire
    assert min(feed.history["KO"]) >= feed.simulated_at.date() - timedelta(days=14)


def test_with_windows_the_replay_ends_at_the_last_day_of_the_whole_history() -> None:
    feed = ReplayFeed(
        instruments=[COCA_COLA],
        markets={"NYSE": NYSE},
        settings=REPLAY_SETTINGS,
        history={"KO": dict(list(HISTORY["KO"].items())[:1])},
        clock=ReplayClock(datetime(2026, 10, 23, 14, tzinfo=UTC), REAL_NOW, speed=60),
        windows=HistoryWindows(
            load=lambda first, last: {
                "KO": {key: value for key, value in HISTORY["KO"].items() if first <= key <= last}
            },
            loaded_until=date(2026, 10, 22),
            last_days={"KO": date(2026, 10, 26)},
        ),
    )

    # La fin vient de la dernière journée connue en base, pas de la seule fenêtre en mémoire
    assert feed.status(REAL_NOW).replay is not None
    feed.tick(REAL_NOW + timedelta(days=30))
    assert feed.is_finished
    # Fin de la journée de bourse du 26/10 à New York (minuit à New York)
    assert feed.simulated_at == NYSE.schedule.trading_day_bounds(date(2026, 10, 26))[1]
