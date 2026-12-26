"""Fil du mode Réel différé (ADR-007 D17, ADR-010) : cotations réelles, repli automatique.

- Chaque instrument qui a une route (`QuoteRoute`) publie les cotations de son fournisseur :
  Yahoo Finance pour la plupart, la Banque centrale de Tunisie pour USD/TND et EUR/TND.
- Les instruments sans route (TUNINDEX, actions de la Bourse de Tunis) restent simulés et
  étiquetés « Simulé ».
- Un instrument qui a une route n'a **jamais** de prix simulé (règle d'or 19, EXT-56) : au
  démarrage, il reprend son dernier vrai cours (clé `quote:real:*`, sinon la dernière journée
  réelle en base) ; si son fournisseur ne répond plus (quota, panne), son dernier vrai cours
  reste, publié une fois avec l'heure de l'interruption (« fil interrompu »), pendant que la BCT
  continue de servir le dinar. L'état publié le dit, fournisseur par fournisseur.
- Les bougies du mode vont dans leur propre série (`REAL`) : celles d'un instrument servi par un
  fournisseur ne viennent que de ses cotations (jamais du repli) ; celles des autres restent
  simulées et étiquetées comme telles. Un graphique ne mélange jamais prix réels et simulés.

Aucune entrée-sortie ici : le worker interroge les fournisseurs (`poll_provider_once`) et appelle
`tick()` ; le fil se teste avec de faux fournisseurs et une horloge fixée.
"""

from collections.abc import Mapping, Set
from dataclasses import replace
from datetime import datetime, timedelta
from decimal import Decimal

from app.domain.candles import Candle, CandleAggregator, Timeframe, trading_date
from app.domain.engine_settings import EngineSettings, MarketMode
from app.domain.provider_health import FallbackReason, ProviderHealth
from app.domain.quote import DataSource, Quote, SessionStatistics, round_to_tick
from app.domain.quote_route import QuoteProvider, QuoteRoute
from app.domain.refresh_planner import RefreshState
from app.domain.session_volume import known_session_volume, traded_since
from app.services.market_data_provider import (
    BatchMarketDataProvider,
    MarketDataProvider,
    ProviderQuotaError,
    ProviderQuote,
    ProviderSymbolNotFoundError,
    ProviderUnavailableError,
)
from app.services.price_feed import (
    FeedStatus,
    PriceFeed,
    ProviderStatus,
    RealDelayedStatus,
)

# Un vrai cours plus ancien (valeur suspendue, retirée de la cote) mérite une question détaillée
# quand la question groupée l'omet : elle donne sa vraie heure. Plus récent, il attend le paquet
# suivant (place pas encore ouverte, week-end, jour férié) sans coûter de question (EXT-59).
STALE_REAL_PRICE = timedelta(days=4)
# Au plus une question détaillée par heure pour un même instrument laissé de côté
DETAIL_RETRY = timedelta(hours=1)


class RealDelayedFeed:
    def __init__(
        self,
        simulated: PriceFeed,
        routes: Mapping[str, QuoteRoute],
        settings: EngineSettings,
        price_scales: Mapping[str, Decimal] | None = None,
        known_quotes: Mapping[str, Quote] | None = None,
        last_real_quotes: Mapping[str, Quote] | None = None,
    ) -> None:
        """`simulated` : fil du mode Simulé (instruments sans route, repli) ; `routes` : symbole
        Floorlight → fournisseur et symbole chez lui ; `settings` : réglages du mode Réel différé ;
        `price_scales` : facteur des prix du fournisseur quand il n'est pas 1 (cents → dollars) ;
        `known_quotes` : dernières cotations publiées avant un redémarrage ; `last_real_quotes` :
        dernier vrai cours de chaque instrument, quand la dernière publiée était simulée."""
        self.simulated = simulated
        self.routes = dict(routes)
        self.settings = settings
        self.price_scales = dict(price_scales or {})
        self.known_quotes = dict(known_quotes or {})
        self.last_real_quotes = dict(last_real_quotes or {})
        # Instruments déjà republiés avec la mention « fil interrompu » pendant ce repli
        self._interrupted: set[str] = set()
        # Dernier vrai cours publié de chaque instrument (le fil simulé interne, lui, continue de
        # calculer des prix qui ne sont jamais publiés pour un instrument servi)
        self._last_real: dict[str, Quote] = {}
        # Laissés de côté par la question groupée, sans vrai cours récent : question détaillée
        # attendue ; et l'heure de la dernière question détaillée de chacun
        self._missing: set[str] = set()
        self._detailed_at: dict[str, datetime] = {}
        # Symboles que le fournisseur dit ne pas connaître, depuis quand (EXT-59)
        self._not_found: dict[str, datetime] = {}
        self.health = {route.provider: ProviderHealth() for route in self.routes.values()}
        self.candles = CandleAggregator()
        self._received: dict[str, ProviderQuote] = {}
        self._published: dict[str, ProviderQuote] = {}
        self._sequences: dict[str, int] = {}
        self._turns: dict[QuoteProvider, int] = {}
        self._refreshed_at: dict[str, datetime] = {}

    @property
    def providers(self) -> list[QuoteProvider]:
        """Fournisseurs utilisés, dans un ordre stable."""
        return sorted(self.health)

    # --- Ce que le worker appelle -------------------------------------------------------------

    def tickers_of(self, provider: QuoteProvider) -> list[tuple[str, str]]:
        """Instruments servis par ce fournisseur : (symbole Floorlight, symbole chez lui)."""
        return sorted(
            (symbol, route.ticker)
            for symbol, route in self.routes.items()
            if route.provider is provider
        )

    def next_ticker(self, provider: QuoteProvider) -> tuple[str, str] | None:
        """Prochain instrument à demander à ce fournisseur, à tour de rôle."""
        tickers = self.tickers_of(provider)
        if not tickers:
            return None
        turn = self._turns.get(provider, 0)
        self._turns[provider] = turn + 1
        return tickers[turn % len(tickers)]

    def ticker_of(self, symbol: str) -> str:
        return self.routes[symbol].ticker

    def refresh_states(
        self, provider: QuoteProvider, now: datetime, watched: Set[str]
    ) -> list[RefreshState]:
        """Où en est chaque instrument du fournisseur, pour le rafraîchissement par paliers."""
        return [
            RefreshState(
                symbol,
                symbol in watched,
                self.simulated.is_open(symbol, now),
                self._refreshed_at.get(symbol),
                needs_detail=symbol in self._missing,
            )
            for symbol, _ in self.tickers_of(provider)
        ]

    def record_batch(
        self, symbols: list[str], quotes_by_ticker: Mapping[str, ProviderQuote], now: datetime
    ) -> None:
        """Réponse d'une question groupée. Un instrument absent de la réponse (aucun cours de
        5 minutes ce jour-là) compte comme relevé ; sans vrai cours, ou avec un vrai cours de plus
        de 4 jours, il attend aussi une question détaillée : elle donne son dernier cours avec sa
        vraie heure (EXT-59)."""
        for symbol in symbols:
            quote = quotes_by_ticker.get(self.ticker_of(symbol))
            if quote is not None:
                self.record_quote(symbol, quote, now)
                continue
            self._refreshed_at[symbol] = now
            if self._needs_detail(symbol, now):
                self._missing.add(symbol)

    def record_detail_asked(self, symbol: str, now: datetime) -> None:
        """Une question détaillée part pour cet instrument : il n'attend plus."""
        self._detailed_at[symbol] = now
        self._missing.discard(symbol)

    def record_quote(self, symbol: str, quote: ProviderQuote, now: datetime) -> None:
        """Cotation reçue : publiée au prochain tick si elle a changé depuis la dernière."""
        self._refreshed_at[symbol] = now
        self._missing.discard(symbol)
        self._not_found.pop(symbol, None)
        self.health[self.routes[symbol].provider].record_success(now)
        quote = quote.scaled(self.price_scales.get(symbol, Decimal(1)))
        published = self._published.get(symbol)
        if published is None or (quote.quoted_at, quote.price) != (
            published.quoted_at,
            published.price,
        ):
            self._received[symbol] = quote

    def record_failure(
        self, provider: QuoteProvider, reason: FallbackReason, now: datetime
    ) -> None:
        self.health[provider].record_failure(reason, now)

    def record_not_found(self, symbol: str, now: datetime) -> None:
        """Le fournisseur ne connaît pas ce symbole : redemandé à son prochain tour, sans jamais
        compter comme une panne du fournisseur ; l'état publié le nomme."""
        self._refreshed_at[symbol] = now
        self._missing.discard(symbol)
        self._not_found.setdefault(symbol, now)

    def mark_refreshed(self, symbol: str, now: datetime) -> None:
        """Question détaillée sans réponse utilisable : l'instrument attend son prochain tour au
        lieu de reprendre toutes les questions détaillées."""
        self._refreshed_at[symbol] = now

    # --- MarketFeed ---------------------------------------------------------------------------

    def initial_quotes(self, now: datetime) -> list[Quote]:
        """Un redémarrage ne repasse jamais un instrument servi par un fournisseur en simulé
        (règle d'or 19) : son dernier vrai cours reste affiché, avec sa vraie heure, jusqu'à la
        prochaine réponse. Si la dernière cotation publiée était simulée (fil démarré en mode
        Simulé, séances ignorées par les parcours), c'est le dernier vrai cours connu qui revient.
        Sans aucun vrai cours connu, rien n'est publié pour lui en attendant le fournisseur."""
        restored = []
        for symbol in sorted(self.routes):
            known = self.known_quotes.get(symbol)
            real = (
                known
                if known is not None and known.source is self._source_of(symbol)
                else self.last_real_quotes.get(symbol)
            )
            if real is not None and real.is_real:
                after = max(real.sequence, known.sequence if known is not None else 0)
                restored.append(self._restored(replace(real, sequence=after), now))
        simulated = self.simulated.initial_quotes(now)
        return [*(quote for quote in simulated if quote.symbol not in self.routes), *restored]

    def tick(self, now: datetime) -> list[Quote]:
        simulated = self.simulated.tick(now)
        # Bougies simulées d'un instrument servi par un fournisseur : oubliées aussitôt
        self.simulated.mark_candles_saved(
            [item for item in self.simulated.pending_candles() if item[0] in self.routes]
        )
        # Seuls les instruments sans fournisseur ont un prix simulé (EXT-56)
        quotes = [quote for quote in simulated if quote.symbol not in self.routes]
        quotes.extend(
            self._real_quote(symbol, received, now)
            for symbol, received in sorted(self._received.items())
            if not self._is_falling_back(symbol)
        )
        quotes.extend(self._interruptions(now))
        self._received.clear()
        return quotes

    def _interruptions(self, now: datetime) -> list[Quote]:
        """Le dernier vrai cours d'un instrument dont le fournisseur ne répond plus, republié une
        seule fois avec l'heure de l'interruption. Dès que le fournisseur répond, la mention est
        retirée de même, sans attendre un nouveau prix : place fermée, il n'en vient aucun."""
        republished = []
        for symbol in sorted(self.routes):
            health = self.health[self.routes[symbol].provider]
            last = self._last_real.get(symbol)
            if health.is_falling_back:
                if symbol in self._interrupted or last is None:
                    continue
                since = health.fallback_since or now
                self._interrupted.add(symbol)
            elif symbol in self._interrupted:
                self._interrupted.discard(symbol)
                # Un nouveau cours publié à ce tour a déjà retiré la mention
                if last is None or last.feed_interrupted_since is None:
                    continue
                since = None
            else:
                continue
            sequence = max(self._sequences.get(symbol, 0), last.sequence) + 1
            self._sequences[symbol] = sequence
            quote = replace(last, sequence=sequence, generated_at=now, feed_interrupted_since=since)
            self._last_real[symbol] = quote
            republished.append(quote)
        return republished

    def status(self, now: datetime) -> FeedStatus:
        """Source du fil : Réel différé, même quand un fournisseur se tait (ses instruments gardent
        leur dernier vrai cours, « fil interrompu »). L'état de chaque fournisseur le dit."""
        return FeedStatus(
            mode=MarketMode.REAL_DELAYED,
            source=DataSource.REAL_DELAYED,
            is_session_schedule_enforced=self.simulated.is_session_schedule_enforced,
            tick_interval_ms=self.settings.tick_interval_ms,
            settings_version=self.settings.version,
            heartbeat_at=now,
            real_delayed=RealDelayedStatus(
                tuple(
                    ProviderStatus(
                        provider=provider,
                        last_success_at=self.health[provider].last_success_at,
                        fallback_reason=self.health[provider].fallback_reason,
                        fallback_since=self.health[provider].fallback_since,
                        retry_at=self.health[provider].retry_at,
                        instruments=len(self.tickers_of(provider)),
                        real_prices=self._real_price_count(provider),
                        not_found=tuple(
                            symbol
                            for symbol, _ in self.tickers_of(provider)
                            if symbol in self._not_found
                        ),
                    )
                    for provider in self.providers
                )
            ),
        )

    def pending_candles(self) -> list[tuple[str, Timeframe, Candle, int]]:
        """Bougies réelles, puis les bougies simulées des instruments sans fournisseur."""
        simulated = [
            item for item in self.simulated.pending_candles() if item[0] not in self.routes
        ]
        return [*self.candles.pending(), *simulated]

    def mark_candles_saved(self, saved: list[tuple[str, Timeframe, Candle, int]]) -> None:
        self.candles.mark_saved([item for item in saved if item[0] in self.routes])
        self.simulated.mark_candles_saved([item for item in saved if item[0] not in self.routes])

    def candle_source(self, symbol: str) -> str:
        source = self._source_of(symbol) if symbol in self.routes else DataSource.SIMULATED
        return source.value

    # --- Détails ------------------------------------------------------------------------------

    def _needs_detail(self, symbol: str, now: datetime) -> bool:
        last = self._last_real.get(symbol)
        if last is None:
            return True
        asked = self._detailed_at.get(symbol)
        is_stale = now - (last.quoted_at or last.generated_at) > STALE_REAL_PRICE
        return is_stale and (asked is None or now - asked >= DETAIL_RETRY)

    def _real_price_count(self, provider: QuoteProvider) -> int:
        """Instruments du fournisseur qui ont un vrai cours publié (même interrompu)."""
        return sum(1 for symbol, _ in self.tickers_of(provider) if symbol in self._last_real)

    def _source_of(self, symbol: str) -> DataSource:
        """Une cotation réelle, ou le prix d'une obligation calculé sur une courbe officielle."""
        if self.routes[symbol].provider is QuoteProvider.OFFICIAL_CURVE:
            return DataSource.COMPUTED_FROM_CURVE
        return DataSource.REAL_DELAYED

    def _is_falling_back(self, symbol: str) -> bool:
        return self.health[self.routes[symbol].provider].is_falling_back

    def _restored(self, quote: Quote, now: datetime) -> Quote:
        """La dernière cotation réelle, republiée sans bougie : celle de son heure existe déjà."""
        quoted_at = quote.quoted_at or quote.generated_at
        session = quote.session
        self._published[quote.symbol] = ProviderQuote(
            quote.price,
            session.previous_close,
            session.open,
            session.high,
            session.low,
            session.volume,
            quoted_at,
        )
        self._sequences[quote.symbol] = quote.sequence + 1
        self.simulated.simulator.prices[quote.symbol] = float(quote.price)
        restored = replace(
            quote,
            sequence=quote.sequence + 1,
            generated_at=now,
            quoted_at=quoted_at,
            feed_interrupted_since=None,
        )
        self._last_real[quote.symbol] = restored
        return restored

    def _real_quote(self, symbol: str, received: ProviderQuote, now: datetime) -> Quote:
        tick = self.simulated.instruments[symbol].tick_size
        previous_volume = self._same_session_volume(symbol, received)
        # Une lecture groupée ne publie pas de volume : la séance garde le dernier connu (AUD-03)
        received = replace(received, volume=known_session_volume(previous_volume, received.volume))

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
            symbol, price, session, sequence, now, self._source_of(symbol), received.quoted_at
        )
        self._add_candle(symbol, received, price, traded_since(previous_volume, received.volume))
        # Le simulateur repart du dernier prix réel : un repli ne fait pas sauter les cours
        self.simulated.simulator.prices[symbol] = float(received.price)
        self.simulated.latest_quotes[symbol] = quote
        self._last_real[symbol] = quote
        self._published[symbol] = received
        return quote

    def _same_session_volume(self, symbol: str, received: ProviderQuote) -> int | None:
        """Le volume cumulé de la dernière lecture publiée, si elle est de la même séance."""
        schedule = self.simulated.markets[self.simulated.instruments[symbol].market_code].schedule
        timezone, day_start = schedule.timezone, schedule.trading_day_starts_at
        previous = self._published.get(symbol)
        if previous is None:
            return None
        previous_day = trading_date(previous.quoted_at, timezone, day_start)
        if previous_day != trading_date(received.quoted_at, timezone, day_start):
            return None
        return previous.volume

    def _add_candle(
        self, symbol: str, received: ProviderQuote, price: Decimal, volume: int
    ) -> None:
        """Bougie à l'heure de la cotation chez le fournisseur. Son volume : l'écart du volume
        cumulé de la séance depuis la lecture précédente ; à la première lecture d'une séance,
        tout son volume cumulé (la bougie du jour vaut le volume publié de la séance ; la
        répartition dans la journée de ce qui précède n'est pas connue). AUD-03, F-MKT-11."""
        schedule = self.simulated.markets[self.simulated.instruments[symbol].market_code].schedule
        timezone, day_start = schedule.timezone, schedule.trading_day_starts_at
        self.candles.add(symbol, received.quoted_at, price, volume, timezone, day_start)


def simulated_settings(settings: EngineSettings) -> EngineSettings:
    """Réglages du fil simulé interne : mêmes paramètres, mode Simulé (étiquette des cotations)."""
    return replace(settings, mode=MarketMode.SIMULATED)


def poll_yahoo_batch_once(
    feed: RealDelayedFeed, provider: BatchMarketDataProvider, symbols: list[str], now: datetime
) -> None:
    """Une question groupée à Yahoo pour ces instruments (20 au plus), si sa santé le permet."""
    code = QuoteProvider.YAHOO_FINANCE
    if not symbols or not feed.health[code].can_ask(now):
        return
    try:
        quotes = provider.latest_quotes([feed.ticker_of(symbol) for symbol in symbols])
    except ProviderQuotaError:
        feed.record_failure(code, FallbackReason.QUOTA, now)
    except ProviderUnavailableError:
        feed.record_failure(code, FallbackReason.UNAVAILABLE, now)
    else:
        feed.record_batch(symbols, quotes, now)


def poll_symbol_once(
    feed: RealDelayedFeed,
    code: QuoteProvider,
    provider: MarketDataProvider,
    symbol: str,
    now: datetime,
) -> None:
    """Une question détaillée pour cet instrument, si la santé du fournisseur le permet."""
    if not feed.health[code].can_ask(now):
        return
    feed.record_detail_asked(symbol, now)
    try:
        quote = provider.latest_quote(feed.ticker_of(symbol))
    except ProviderSymbolNotFoundError:
        feed.record_not_found(symbol, now)
    except ProviderQuotaError:
        feed.record_failure(code, FallbackReason.QUOTA, now)
    except ProviderUnavailableError:
        feed.record_failure(code, FallbackReason.UNAVAILABLE, now)
        feed.mark_refreshed(symbol, now)
    else:
        feed.record_quote(symbol, quote, now)


def poll_provider_once(
    feed: RealDelayedFeed,
    provider_code: QuoteProvider,
    provider: MarketDataProvider,
    now: datetime,
) -> str | None:
    """Une question au fournisseur (son instrument suivant), si sa santé le permet. Renvoie le
    symbole demandé, None si rien n'a été demandé (repli en attente du prochain essai)."""
    if not feed.health[provider_code].can_ask(now):
        return None
    target = feed.next_ticker(provider_code)
    if target is None:
        return None
    symbol, ticker = target
    try:
        quote = provider.latest_quote(ticker)
    except ProviderSymbolNotFoundError:
        feed.record_not_found(symbol, now)
    except ProviderQuotaError:
        feed.record_failure(provider_code, FallbackReason.QUOTA, now)
    except ProviderUnavailableError:
        feed.record_failure(provider_code, FallbackReason.UNAVAILABLE, now)
    else:
        feed.record_quote(symbol, quote, now)
    return symbol
