"""Mode Réel différé, tick par tick, avec un faux fournisseur (ADR-007 D17)."""

from dataclasses import replace
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.domain.candles import Timeframe
from app.domain.engine_settings import MarketMode
from app.domain.provider_health import FallbackReason
from app.domain.quote import DataSource
from app.services.market_data_provider import (
    ProviderQuotaError,
    ProviderQuote,
    ProviderUnavailableError,
)
from app.services.real_delayed_feed import RealDelayedFeed, poll_provider_once
from tests.test_price_feed import SETTINGS, TUESDAY_SESSION, build_feed

REAL_SETTINGS = replace(SETTINGS, mode=MarketMode.REAL_DELAYED, version=2)
# Cotation de Coca-Cola chez le fournisseur : 10:00:02 à New York, différée
KO_AT_10 = ProviderQuote(
    price=Decimal("91.183"),
    previous_close=Decimal("92.7"),
    open=Decimal("92.10"),
    high=Decimal("92.945"),
    low=Decimal("90.81"),
    volume=1_000_000,
    quoted_at=datetime(2026, 10, 27, 14, 0, 2, tzinfo=UTC),
)


class FakeProvider:
    """Rend, à chaque question, la réponse suivante de la liste (cotation ou erreur)."""

    def __init__(self, *answers: ProviderQuote | Exception) -> None:
        self.answers = list(answers)
        self.asked: list[str] = []

    def latest_quote(self, ticker: str) -> ProviderQuote:
        self.asked.append(ticker)
        answer = self.answers.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer


def real_feed() -> RealDelayedFeed:
    """Coca-Cola a un symbole chez le fournisseur ; EUR/USD n'en a pas ici (comme une
    obligation) : il reste simulé."""
    simulated = build_feed()
    simulated.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    return RealDelayedFeed(simulated, {"KO": "KO"}, REAL_SETTINGS)


def test_before_the_first_answer_every_instrument_is_simulated_and_labelled_so() -> None:
    feed = real_feed()

    quotes = feed.tick(TUESDAY_SESSION)

    assert {quote.source for quote in quotes} == {DataSource.SIMULATED}


def test_a_real_quote_replaces_the_simulated_one_with_its_session() -> None:
    feed = real_feed()
    poll_provider_once(feed, FakeProvider(KO_AT_10), TUESDAY_SESSION)

    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=1))}

    coca_cola = quotes["KO"]
    assert coca_cola.source is DataSource.REAL_DELAYED
    # Publiée maintenant, datée de sa place (elle date la bougie en cours du navigateur)
    assert coca_cola.generated_at == TUESDAY_SESSION + timedelta(seconds=1)
    assert coca_cola.quoted_at == KO_AT_10.quoted_at
    # Arrondi au pas de 0,01
    assert coca_cola.price == Decimal("91.18")
    assert (coca_cola.session.previous_close, coca_cola.session.open) == (
        Decimal("92.70"),
        Decimal("92.10"),
    )
    assert coca_cola.session.volume == 1_000_000
    # L'instrument sans symbole chez le fournisseur reste simulé
    assert quotes["EURUSD"].source is DataSource.SIMULATED


def test_an_unchanged_answer_is_not_published_again_and_no_simulated_price_comes_back() -> None:
    feed = real_feed()
    provider = FakeProvider(KO_AT_10, KO_AT_10)
    poll_provider_once(feed, provider, TUESDAY_SESSION)
    feed.tick(TUESDAY_SESSION + timedelta(seconds=1))

    poll_provider_once(feed, provider, TUESDAY_SESSION + timedelta(seconds=4))
    later = feed.tick(TUESDAY_SESSION + timedelta(seconds=5))

    assert [quote.symbol for quote in later] == ["EURUSD"]


def test_after_three_failures_everything_falls_back_to_simulated_without_a_jump() -> None:
    feed = real_feed()
    failures = [ProviderUnavailableError("panne")] * 3
    provider = FakeProvider(KO_AT_10, *failures)
    poll_provider_once(feed, provider, TUESDAY_SESSION)
    feed.tick(TUESDAY_SESSION + timedelta(seconds=1))

    for second in (4, 8, 12):
        poll_provider_once(feed, provider, TUESDAY_SESSION + timedelta(seconds=second))
    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=13))}

    status = feed.status(TUESDAY_SESSION + timedelta(seconds=13))
    assert status.source is DataSource.SIMULATED
    assert status.mode is MarketMode.REAL_DELAYED
    assert status.to_message()["realDelayed"] == {
        "provider": "Yahoo Finance",
        "lastSuccessAt": "2026-10-27T14:00:00Z",
        "fallbackReason": "UNAVAILABLE",
        "fallbackSince": "2026-10-27T14:00:12Z",
        "retryAt": "2026-10-27T14:05:12Z",
    }
    coca_cola = quotes["KO"]
    assert coca_cola.source is DataSource.SIMULATED
    # Le simulateur est reparti du dernier prix réel (91,18) : une seconde plus tard, il en est
    # tout près
    assert abs(coca_cola.price - Decimal("91.18")) < Decimal("0.50")


def test_a_reached_quota_falls_back_at_once_and_the_provider_waits_15_minutes() -> None:
    feed = real_feed()
    provider = FakeProvider(ProviderQuotaError("429"))

    poll_provider_once(feed, provider, TUESDAY_SESSION)

    real_delayed = feed.status(TUESDAY_SESSION).real_delayed
    assert real_delayed is not None
    assert real_delayed.fallback_reason is FallbackReason.QUOTA
    assert poll_provider_once(feed, provider, TUESDAY_SESSION + timedelta(minutes=14)) is None
    assert provider.asked == ["KO"]


def test_the_first_success_after_the_wait_brings_real_quotes_back() -> None:
    feed = real_feed()
    later = replace(
        KO_AT_10, price=Decimal("91.60"), quoted_at=KO_AT_10.quoted_at + timedelta(minutes=16)
    )
    provider = FakeProvider(ProviderQuotaError("429"), later)
    poll_provider_once(feed, provider, TUESDAY_SESSION)

    poll_provider_once(feed, provider, TUESDAY_SESSION + timedelta(minutes=15))
    quotes = {q.symbol: q for q in feed.tick(TUESDAY_SESSION + timedelta(minutes=15, seconds=1))}

    assert feed.status(TUESDAY_SESSION).source is DataSource.REAL_DELAYED
    assert quotes["KO"].source is DataSource.REAL_DELAYED
    assert quotes["KO"].price == Decimal("91.60")


def test_only_real_quotes_make_candles_dated_at_the_provider_time() -> None:
    feed = real_feed()
    second = replace(
        KO_AT_10,
        price=Decimal("91.40"),
        volume=1_250_000,
        quoted_at=KO_AT_10.quoted_at + timedelta(seconds=30),
    )
    provider = FakeProvider(KO_AT_10, second)
    poll_provider_once(feed, provider, TUESDAY_SESSION)
    feed.tick(TUESDAY_SESSION + timedelta(seconds=1))
    poll_provider_once(feed, provider, TUESDAY_SESSION + timedelta(seconds=40))
    feed.tick(TUESDAY_SESSION + timedelta(seconds=41))

    pending = feed.pending_candles()

    minute = next(
        candle
        for symbol, timeframe, candle, _ in pending
        if symbol == "KO" and timeframe is Timeframe.M1
    )
    assert minute.open_time == datetime(2026, 10, 27, 14, 0, tzinfo=UTC)
    assert (minute.open, minute.close) == (Decimal("91.18"), Decimal("91.40"))
    # Première cotation de la séance : volume inconnu (0) ; ensuite l'écart du volume cumulé
    assert minute.volume == 250_000
    assert feed.candle_source("KO") == "REAL_DELAYED"


def test_an_instrument_without_provider_keeps_its_simulated_candles_labelled_so() -> None:
    feed = real_feed()
    for second in range(3):
        feed.tick(TUESDAY_SESSION + timedelta(seconds=second))

    pending = feed.pending_candles()

    # Coca-Cola (servi par le fournisseur) n'a aucune bougie simulée ; EUR/USD garde les siennes
    assert {symbol for symbol, _, _, _ in pending} == {"EURUSD"}
    assert feed.candle_source("EURUSD") == "SIMULATED"
    feed.mark_candles_saved(pending)
    assert feed.pending_candles() == []


def test_instruments_are_asked_in_turn() -> None:
    simulated = build_feed()
    feed = RealDelayedFeed(simulated, {"KO": "KO", "EURUSD": "EURUSD=X"}, REAL_SETTINGS)

    asked = [feed.next_ticker() for _ in range(3)]

    assert asked == [("EURUSD", "EURUSD=X"), ("KO", "KO"), ("EURUSD", "EURUSD=X")]


def test_a_quote_in_us_cents_is_published_in_dollars() -> None:
    # Le fournisseur cote Coca-Cola en cents dans cet exemple : 9 118,3 cents = 91,183 USD
    in_cents = ProviderQuote(
        price=Decimal("9118.3"),
        previous_close=Decimal("9270"),
        open=Decimal("9210"),
        high=Decimal("9294.5"),
        low=Decimal("9081"),
        volume=1_000_000,
        quoted_at=KO_AT_10.quoted_at,
    )
    simulated = build_feed()
    simulated.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    feed = RealDelayedFeed(simulated, {"KO": "KO"}, REAL_SETTINGS, {"KO": Decimal("0.01")})
    poll_provider_once(feed, FakeProvider(in_cents), TUESDAY_SESSION)

    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=1))}

    assert quotes["KO"].price == Decimal("91.18")
    assert quotes["KO"].session.high == Decimal("92.94")
    assert quotes["KO"].session.previous_close == Decimal("92.70")
