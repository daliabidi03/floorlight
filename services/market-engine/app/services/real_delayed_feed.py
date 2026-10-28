"""Fil du mode Réel différé (ADR-007 D17) : cotations réelles, repli automatique sur le simulé.

- Les instruments qui ont un symbole chez le fournisseur (actions, matières premières,
  devises) publient ses cotations, différées selon la place, dès qu'elles changent.
- Les obligations, sans cotation gratuite en séance, restent simulées et étiquetées « Simulé ».
- Si le fournisseur ne répond plus (quota, panne), tous les instruments repassent au simulé,
  sans saut : le simulateur repart du dernier prix réel reçu. L'état publié le dit.
- Les bougies du mode vont dans leur propre série (`REAL`) : celles des instruments servis par
  le fournisseur ne viennent que de ses cotations (jamais du repli) ; celles des obligations
  restent simulées et étiquetées comme telles. Un graphique ne mélange jamais prix réels et
  simulés.

Aucune entrée-sortie ici : le worker interroge le fournisseur (`poll_provider_once`) et appelle
`tick()` ; le fil se teste avec un faux fournisseur et une horloge fixée.
"""

from collections.abc import Mapping
from dataclasses import replace
from datetime import datetime
from decimal import Decimal

from app.domain.candles import Candle, CandleAggregator, Timeframe, trading_date
from app.domain.engine_settings import EngineSettings, MarketMode
from app.domain.provider_health import FallbackReason, ProviderHealth
from app.domain.quote import DataSource, Quote, SessionStatistics, round_to_tick
from app.services.market_data_provider import (
    MarketDataProvider,
    ProviderQuotaError,
    ProviderQuote,
    ProviderUnavailableError,
)
from app.services.price_feed import FeedStatus, PriceFeed, RealDelayedStatus

PROVIDER_NAME = "Yahoo Finance"


class RealDelayedFeed:
    def __init__(
        self,
        simulated: PriceFeed,
        tickers: Mapping[str, str],
        settings: EngineSettings,
        price_scales: Mapping[str, Decimal] | None = None,
    ) -> None:
        """`simulated` : fil du mode Simulé (obligations, repli) ; `tickers` : symbole Floorlight →
        symbole chez le fournisseur ; `settings` : réglages du mode Réel différé ;
        `price_scales` : facteur des prix du fournisseur quand il n'est pas 1 (cents → dollars)."""
        self.simulated = simulated
        self.tickers = dict(tickers)
        self.settings = settings
        self.price_scales = dict(price_scales or {})
        self.health = ProviderHealth()
        self.candles = CandleAggregator()
        self._received: dict[str, ProviderQuote] = {}
        self._published: dict[str, ProviderQuote] = {}
        self._sequences: dict[str, int] = {}
        self._turn = 0

    # --- Ce que le worker appelle -------------------------------------------------------------

    def next_ticker(self) -> tuple[str, str] | None:
        """Prochain instrument à demander au fournisseur, à tour de rôle."""
        if not self.tickers:
            return None
        symbols = sorted(self.tickers)
        symbol = symbols[self._turn % len(symbols)]
        self._turn += 1
        return symbol, self.tickers[symbol]

    def record_quote(self, symbol: str, quote: ProviderQuote, now: datetime) -> None:
        """Cotation reçue : publiée au prochain tick si elle a changé depuis la dernière."""
        self.health.record_success(now)
        quote = quote.scaled(self.price_scales.get(symbol, Decimal(1)))
        published = self._published.get(symbol)
        if published is None or (quote.quoted_at, quote.price) != (
            published.quoted_at,
            published.price,
        ):
            self._received[symbol] = quote

    def record_failure(self, reason: FallbackReason, now: datetime) -> None:
        self.health.record_failure(reason, now)

    # --- MarketFeed ---------------------------------------------------------------------------

    def initial_quotes(self, now: datetime) -> list[Quote]:
        return self.simulated.initial_quotes(now)

    def tick(self, now: datetime) -> list[Quote]:
        simulated = self.simulated.tick(now)
        # Bougies simulées d'un instrument servi par le fournisseur : oubliées aussitôt
        self.simulated.mark_candles_saved(
            [item for item in self.simulated.pending_candles() if item[0] in self.tickers]
        )
        quotes = [quote for quote in simulated if not self._is_real(quote.symbol)]
        if not self.health.is_falling_back:
            quotes.extend(
                self._real_quote(symbol, received, now)
                for symbol, received in sorted(self._received.items())
            )
        self._received.clear()
        return quotes

    def status(self, now: datetime) -> FeedStatus:
        health = self.health
        return FeedStatus(
            mode=MarketMode.REAL_DELAYED,
            source=DataSource.SIMULATED if health.is_falling_back else DataSource.REAL_DELAYED,
            is_session_schedule_enforced=self.simulated.is_session_schedule_enforced,
            tick_interval_ms=self.settings.tick_interval_ms,
            settings_version=self.settings.version,
            heartbeat_at=now,
            real_delayed=RealDelayedStatus(
                provider=PROVIDER_NAME,
                last_success_at=health.last_success_at,
                fallback_reason=health.fallback_reason,
                fallback_since=health.fallback_since,
                retry_at=health.retry_at,
            ),
        )

    def pending_candles(self) -> list[tuple[str, Timeframe, Candle, int]]:
        """Bougies réelles, puis les bougies simulées des instruments sans fournisseur."""
        simulated = [
            item for item in self.simulated.pending_candles() if item[0] not in self.tickers
        ]
        return [*self.candles.pending(), *simulated]

    def mark_candles_saved(self, saved: list[tuple[str, Timeframe, Candle, int]]) -> None:
        self.candles.mark_saved([item for item in saved if item[0] in self.tickers])
        self.simulated.mark_candles_saved([item for item in saved if item[0] not in self.tickers])

    def candle_source(self, symbol: str) -> str:
        source = DataSource.REAL_DELAYED if symbol in self.tickers else DataSource.SIMULATED
        return source.value

    # --- Détails ------------------------------------------------------------------------------

    def _is_real(self, symbol: str) -> bool:
        """Instrument servi par le fournisseur : il a déjà reçu une cotation réelle, hors repli."""
        if self.health.is_falling_back:
            return False
        return symbol in self._published or symbol in self._received

    def _real_quote(self, symbol: str, received: ProviderQuote, now: datetime) -> Quote:
        tick = self.simulated.instruments[symbol].tick_size

        def to_tick(value: Decimal) -> Decimal:
            return round_to_tick(float(value), tick)

        price = to_tick(received.price)
        session = SessionStatistics(
            previous_close=to_tick(received.previous_close),
            open=to_tick(received.open),
            high=max(to_tick(received.high), price),
            low=min(to_tick(received.low), price),
            volume=received.volume,
        )
        sequence = self._sequences.get(symbol, 0) + 1
        self._sequences[symbol] = sequence
        # Heure de publication, comme tout fil : l'ordre des cotations reste juste chez core-api
        # et dans le navigateur. L'heure de la cotation chez le fournisseur date la bougie.
        quote = Quote(
            symbol, price, session, sequence, now, DataSource.REAL_DELAYED, received.quoted_at
        )
        self._add_candle(symbol, received, price)
        # Le simulateur repart du dernier prix réel : un repli ne fait pas sauter les cours
        self.simulated.simulator.prices[symbol] = float(received.price)
        self.simulated.latest_quotes[symbol] = quote
        self._published[symbol] = received
        return quote

    def _add_candle(self, symbol: str, received: ProviderQuote, price: Decimal) -> None:
        """Bougie à l'heure de la cotation chez le fournisseur. Son volume : l'écart du volume
        cumulé de la séance ; nul à la première cotation reçue d'une séance (on ne sait pas
        comment ce volume s'est réparti dans la journée)."""
        schedule = self.simulated.markets[self.simulated.instruments[symbol].market_code].schedule
        timezone, day_start = schedule.timezone, schedule.trading_day_starts_at
        previous = self._published.get(symbol)
        same_day = previous is not None and trading_date(
            previous.quoted_at, timezone, day_start
        ) == trading_date(received.quoted_at, timezone, day_start)
        volume = max(received.volume - previous.volume, 0) if previous and same_day else 0
        self.candles.add(symbol, received.quoted_at, price, volume, timezone, day_start)


def simulated_settings(settings: EngineSettings) -> EngineSettings:
    """Réglages du fil simulé interne : mêmes paramètres, mode Simulé (étiquette des cotations)."""
    return replace(settings, mode=MarketMode.SIMULATED)


def poll_provider_once(
    feed: RealDelayedFeed, provider: MarketDataProvider, now: datetime
) -> str | None:
    """Une question au fournisseur (l'instrument suivant), si sa santé le permet. Renvoie le
    symbole demandé, None si rien n'a été demandé (repli en attente du prochain essai)."""
    if not feed.health.can_ask(now):
        return None
    target = feed.next_ticker()
    if target is None:
        return None
    symbol, ticker = target
    try:
        quote = provider.latest_quote(ticker)
    except ProviderQuotaError:
        feed.record_failure(FallbackReason.QUOTA, now)
    except ProviderUnavailableError:
        feed.record_failure(FallbackReason.UNAVAILABLE, now)
    else:
        feed.record_quote(symbol, quote, now)
    return symbol
