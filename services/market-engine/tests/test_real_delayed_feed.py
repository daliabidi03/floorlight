"""Mode Réel différé, tick par tick, avec un faux fournisseur (ADR-007 D17)."""

from collections.abc import Sequence
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from decimal import Decimal

from app.domain.candles import Timeframe
from app.domain.engine_settings import MarketMode
from app.domain.provider_health import FallbackReason
from app.domain.quote import DataSource
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.services.market_data_provider import (
    ProviderQuotaError,
    ProviderQuote,
    ProviderUnavailableError,
)
from app.services.real_delayed_feed import (
    RealDelayedFeed,
    poll_provider_once,
    poll_symbol_once,
    poll_yahoo_batch_once,
)
from tests.test_price_feed import SETTINGS, TUESDAY_SESSION, build_feed

REAL_SETTINGS = replace(SETTINGS, mode=MarketMode.REAL_DELAYED, version=2)
YAHOO = QuoteProvider.YAHOO_FINANCE
BCT = QuoteProvider.BCT
KO_ROUTE = QuoteRoute(YAHOO, "KO", None)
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
    return RealDelayedFeed(simulated, {"KO": KO_ROUTE}, REAL_SETTINGS)


def test_before_the_first_answer_every_instrument_is_simulated_and_labelled_so() -> None:
    feed = real_feed()

    quotes = feed.tick(TUESDAY_SESSION)

    assert {quote.source for quote in quotes} == {DataSource.SIMULATED}


def test_after_a_restart_a_real_quote_stays_real_with_its_true_time() -> None:
    simulated = build_feed()
    simulated.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    before = RealDelayedFeed(simulated, {"KO": KO_ROUTE}, REAL_SETTINGS)
    poll_provider_once(before, YAHOO, FakeProvider(KO_AT_10), TUESDAY_SESSION)
    last = {q.symbol: q for q in before.tick(TUESDAY_SESSION + timedelta(seconds=1))}["KO"]

    restarted = build_feed()
    restarted.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    feed = RealDelayedFeed(restarted, {"KO": KO_ROUTE}, REAL_SETTINGS, known_quotes={"KO": last})
    start = TUESDAY_SESSION + timedelta(minutes=5)

    first = {quote.symbol: quote for quote in feed.initial_quotes(start)}
    next_tick = {q.symbol: q for q in feed.tick(start + timedelta(seconds=1))}

    assert first["KO"].source is DataSource.REAL_DELAYED
    assert first["KO"].price == last.price
    assert first["KO"].quoted_at == KO_AT_10.quoted_at
    assert first["KO"].sequence > last.sequence
    # Le simulateur ne repasse pas par-dessus, et rien ne vient toucher les bougies du jour
    assert "KO" not in next_tick
    assert not [item for item in feed.pending_candles() if item[0] == "KO"]


def test_a_simulated_quote_is_not_restored_as_a_real_one() -> None:
    simulated = build_feed()
    simulated.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    last = next(q for q in simulated.tick(TUESDAY_SESSION) if q.symbol == "KO")

    restarted = build_feed()
    restarted.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    feed = RealDelayedFeed(restarted, {"KO": KO_ROUTE}, REAL_SETTINGS, known_quotes={"KO": last})

    first = {quote.symbol: quote for quote in feed.initial_quotes(TUESDAY_SESSION)}

    assert first["KO"].source is DataSource.SIMULATED


def test_a_real_quote_replaces_the_simulated_one_with_its_session() -> None:
    feed = real_feed()
    poll_provider_once(feed, YAHOO, FakeProvider(KO_AT_10), TUESDAY_SESSION)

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


def test_a_price_computed_on_an_official_curve_says_so_and_is_not_a_quotation() -> None:
    # Seule la route compte : un instrument servi par la courbe officielle (en vrai, une
    # obligation) publie un prix « calculé », jamais présenté comme une cotation de marché
    simulated = build_feed()
    simulated.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    route = QuoteRoute(QuoteProvider.OFFICIAL_CURVE, "KO", None)
    feed = RealDelayedFeed(simulated, {"KO": route}, REAL_SETTINGS)
    poll_provider_once(feed, QuoteProvider.OFFICIAL_CURVE, FakeProvider(KO_AT_10), TUESDAY_SESSION)

    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=1))}

    assert quotes["KO"].source is DataSource.COMPUTED_FROM_CURVE
    assert feed.candle_source("KO") == "COMPUTED_FROM_CURVE"
    assert quotes["EURUSD"].source is DataSource.SIMULATED


def test_an_unchanged_answer_is_not_published_again_and_no_simulated_price_comes_back() -> None:
    feed = real_feed()
    provider = FakeProvider(KO_AT_10, KO_AT_10)
    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION)
    feed.tick(TUESDAY_SESSION + timedelta(seconds=1))

    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION + timedelta(seconds=4))
    later = feed.tick(TUESDAY_SESSION + timedelta(seconds=5))

    assert [quote.symbol for quote in later] == ["EURUSD"]


def test_after_three_failures_everything_falls_back_to_simulated_without_a_jump() -> None:
    feed = real_feed()
    failures = [ProviderUnavailableError("panne")] * 3
    provider = FakeProvider(KO_AT_10, *failures)
    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION)
    feed.tick(TUESDAY_SESSION + timedelta(seconds=1))

    for second in (4, 8, 12):
        poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION + timedelta(seconds=second))
    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=13))}

    status = feed.status(TUESDAY_SESSION + timedelta(seconds=13))
    assert status.source is DataSource.SIMULATED
    assert status.mode is MarketMode.REAL_DELAYED
    assert status.to_message()["realDelayed"] == {
        "providers": [
            {
                "provider": "YAHOO_FINANCE",
                "name": "Yahoo Finance",
                "lastSuccessAt": "2026-10-27T14:00:00Z",
                "fallbackReason": "UNAVAILABLE",
                "fallbackSince": "2026-10-27T14:00:12Z",
                "retryAt": "2026-10-27T14:05:12Z",
            }
        ]
    }
    coca_cola = quotes["KO"]
    assert coca_cola.source is DataSource.SIMULATED
    # Le simulateur est reparti du dernier prix réel (91,18) : une seconde plus tard, il en est
    # tout près
    assert abs(coca_cola.price - Decimal("91.18")) < Decimal("0.50")


def test_a_reached_quota_falls_back_at_once_and_the_provider_waits_15_minutes() -> None:
    feed = real_feed()
    provider = FakeProvider(ProviderQuotaError("429"))

    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION)

    real_delayed = feed.status(TUESDAY_SESSION).real_delayed
    assert real_delayed is not None
    assert real_delayed.providers[0].fallback_reason is FallbackReason.QUOTA
    assert (
        poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION + timedelta(minutes=14)) is None
    )
    assert provider.asked == ["KO"]


def test_the_first_success_after_the_wait_brings_real_quotes_back() -> None:
    feed = real_feed()
    later = replace(
        KO_AT_10, price=Decimal("91.60"), quoted_at=KO_AT_10.quoted_at + timedelta(minutes=16)
    )
    provider = FakeProvider(ProviderQuotaError("429"), later)
    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION)

    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION + timedelta(minutes=15))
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
    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION)
    feed.tick(TUESDAY_SESSION + timedelta(seconds=1))
    poll_provider_once(feed, YAHOO, provider, TUESDAY_SESSION + timedelta(seconds=40))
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
    feed = RealDelayedFeed(
        simulated, {"KO": KO_ROUTE, "EURUSD": QuoteRoute(YAHOO, "EURUSD=X", 0)}, REAL_SETTINGS
    )

    asked = [feed.next_ticker(YAHOO) for _ in range(3)]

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
    feed = RealDelayedFeed(simulated, {"KO": KO_ROUTE}, REAL_SETTINGS, {"KO": Decimal("0.01")})
    poll_provider_once(feed, YAHOO, FakeProvider(in_cents), TUESDAY_SESSION)

    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=1))}

    assert quotes["KO"].price == Decimal("91.18")
    assert quotes["KO"].session.high == Decimal("92.94")
    assert quotes["KO"].session.previous_close == Decimal("92.70")


# --- Plusieurs fournisseurs (ADR-010) -----------------------------------------------------------
# Cours officiel de la BCT pour USD/TND : journée du 26/10/2026, datée de son début à Tunis.
TND_ON_26 = ProviderQuote(
    price=Decimal("2.9997"),
    previous_close=Decimal("2.9969"),
    open=Decimal("2.9997"),
    high=Decimal("2.9997"),
    low=Decimal("2.9997"),
    volume=0,
    quoted_at=datetime(2026, 10, 25, 23, 0, tzinfo=UTC),
)


def two_provider_feed() -> RealDelayedFeed:
    """Coca-Cola chez Yahoo, EUR/USD (ici dans le rôle d'USD/TND) chez la BCT."""
    simulated = build_feed()
    simulated.settings = replace(REAL_SETTINGS, mode=MarketMode.SIMULATED)
    routes = {"KO": KO_ROUTE, "EURUSD": QuoteRoute(BCT, "USD", None)}
    return RealDelayedFeed(simulated, routes, REAL_SETTINGS)


def test_each_provider_is_asked_for_its_own_instruments_only() -> None:
    feed = two_provider_feed()

    assert feed.providers == [BCT, YAHOO]
    assert feed.next_ticker(YAHOO) == ("KO", "KO")
    assert feed.next_ticker(BCT) == ("EURUSD", "USD")


def test_a_provider_down_falls_back_alone_the_other_keeps_its_real_quotes() -> None:
    feed = two_provider_feed()
    poll_provider_once(feed, BCT, FakeProvider(TND_ON_26), TUESDAY_SESSION)
    for second in (0, 4, 8):
        poll_provider_once(
            feed,
            YAHOO,
            FakeProvider(ProviderUnavailableError("panne")),
            TUESDAY_SESSION + timedelta(seconds=second),
        )

    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=9))}
    status = feed.status(TUESDAY_SESSION + timedelta(seconds=9))

    assert quotes["KO"].source is DataSource.SIMULATED
    assert quotes["EURUSD"].source is DataSource.REAL_DELAYED
    assert quotes["EURUSD"].price == Decimal("2.99970")
    assert quotes["EURUSD"].quoted_at == TND_ON_26.quoted_at
    # Un fournisseur répond encore : la plateforme reste en Réel différé, et dit qui est en repli
    assert status.source is DataSource.REAL_DELAYED
    assert status.real_delayed is not None
    reasons = {p.provider: p.fallback_reason for p in status.real_delayed.providers}
    assert reasons == {BCT: None, YAHOO: FallbackReason.UNAVAILABLE}


def test_when_every_provider_falls_back_the_platform_says_simulated() -> None:
    feed = two_provider_feed()
    poll_provider_once(feed, BCT, FakeProvider(ProviderQuotaError("429")), TUESDAY_SESSION)
    poll_provider_once(feed, YAHOO, FakeProvider(ProviderQuotaError("429")), TUESDAY_SESSION)

    assert feed.status(TUESDAY_SESSION).source is DataSource.SIMULATED


class FakeBatchProvider:
    """Rend une réponse groupée (cotations par symbole Yahoo) ou une erreur."""

    def __init__(self, answer: dict[str, ProviderQuote] | Exception) -> None:
        self.answer = answer
        self.asked: list[list[str]] = []

    def latest_quotes(self, tickers: Sequence[str]) -> dict[str, ProviderQuote]:
        self.asked.append(list(tickers))
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


def test_refresh_states_say_which_instrument_is_watched_open_and_when_last_refreshed() -> None:
    feed = real_feed()

    (before,) = feed.refresh_states(YAHOO, TUESDAY_SESSION, watched={"KO"})
    assert (before.symbol, before.is_watched, before.is_open, before.last_refreshed) == (
        "KO",
        True,
        True,
        None,
    )
    poll_symbol_once(feed, YAHOO, FakeProvider(KO_AT_10), "KO", TUESDAY_SESSION)
    (after,) = feed.refresh_states(YAHOO, TUESDAY_SESSION, watched=set())
    assert (after.is_watched, after.last_refreshed) == (False, TUESDAY_SESSION)


def test_a_batch_answer_is_published_and_a_symbol_missing_from_it_still_counts_as_refreshed() -> (
    None
):
    feed = real_feed()
    provider = FakeBatchProvider({"KO": KO_AT_10})

    poll_yahoo_batch_once(feed, provider, ["KO"], TUESDAY_SESSION)
    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION + timedelta(seconds=1))}

    assert provider.asked == [["KO"]]
    assert quotes["KO"].source is DataSource.REAL_DELAYED
    empty = real_feed()
    poll_yahoo_batch_once(empty, FakeBatchProvider({}), ["KO"], TUESDAY_SESSION)
    (state,) = empty.refresh_states(YAHOO, TUESDAY_SESSION, watched=set())
    assert state.last_refreshed == TUESDAY_SESSION


def test_a_batch_refused_for_quota_puts_yahoo_in_fallback() -> None:
    feed = real_feed()

    poll_yahoo_batch_once(
        feed, FakeBatchProvider(ProviderQuotaError("429")), ["KO"], TUESDAY_SESSION
    )

    assert feed.health[YAHOO].is_falling_back
    assert feed.health[YAHOO].fallback_reason is FallbackReason.QUOTA
