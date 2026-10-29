package tn.esprit.floorlight.market.application;

import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.PriceChanged;
import tn.esprit.floorlight.market.domain.LatestQuotes;
import tn.esprit.floorlight.market.domain.MarketFeedStatusReceived;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteBroadcast;
import tn.esprit.floorlight.market.domain.QuoteReceived;
import tn.esprit.floorlight.market.domain.QuoteThrottle;

/**
 * Relais des cotations (ADR-002 D5) : chaque cotation reçue de market-engine met le cache à jour,
 * puis part vers les navigateurs, au plus 4 fois par seconde et par symbole.
 *
 * <p>La mesure {@code floorlight.quotes.delivery} donne le délai entre la génération du prix et son
 * envoi au navigateur (NFR-01 : moins d'1 seconde jusqu'à l'affichage) ; {@code
 * floorlight.quotes.received} compte les cotations reçues et retenues (page d'accueil, ADR-015).
 */
@Component
class QuoteRelay {

    static final Duration MINIMUM_INTERVAL = Duration.ofMillis(250);
    private static final Logger LOGGER = LoggerFactory.getLogger(QuoteRelay.class);

    private final QuoteCache cache;
    private final QuoteBroadcast broadcast;
    private final LatestQuotes latestQuotes;
    private final TaskScheduler scheduler;
    private final Clock clock;
    private final ApplicationEventPublisher events;
    private final QuoteThrottle throttle = new QuoteThrottle(MINIMUM_INTERVAL);
    private final Timer deliveryDelay;
    private final Counter received;

    QuoteRelay(
            QuoteCache cache,
            QuoteBroadcast broadcast,
            LatestQuotes latestQuotes,
            @Qualifier("taskScheduler") TaskScheduler scheduler,
            Clock clock,
            ApplicationEventPublisher events,
            MeterRegistry meterRegistry) {
        this.cache = cache;
        this.broadcast = broadcast;
        this.latestQuotes = latestQuotes;
        this.scheduler = scheduler;
        this.clock = clock;
        this.events = events;
        this.deliveryDelay = Timer.builder("floorlight.quotes.delivery")
                .description("Délai entre la génération d'un prix et son envoi au navigateur")
                .publishPercentileHistogram()
                .register(meterRegistry);
        this.received = Counter.builder("floorlight.quotes.received")
                .description("Cotations reçues de market-engine et retenues (plus récentes que le cache)")
                .register(meterRegistry);
    }

    /** Au démarrage, les dernières cotations conservées par market-engine remplissent le cache. */
    @EventListener(ApplicationReadyEvent.class)
    void restoreLatestQuotes() {
        int restored = 0;
        for (Quote quote : latestQuotes.readAll()) {
            if (cache.update(quote)) {
                restored++;
            }
        }
        LOGGER.atInfo().addKeyValue("quotes", restored).log("Dernières cotations relues");
    }

    @EventListener
    void onQuote(QuoteReceived event) {
        Quote quote = event.quote();
        if (!cache.update(quote)) {
            return;
        }
        received.increment();
        events.publishEvent(new PriceChanged(quote.symbol(), quote.price(), quote.quotedAt()));
        switch (throttle.offer(quote, clock.instant())) {
            case QuoteThrottle.Decision.SendNow sendNow -> send(sendNow.quote());
            case QuoteThrottle.Decision.Deferred deferred -> {
                if (!deferred.isAlreadyScheduled()) {
                    scheduler.schedule(() -> releasePending(quote.symbol()), deferred.sendAt());
                }
            }
        }
    }

    @EventListener
    void onStatus(MarketFeedStatusReceived event) {
        cache.updateStatus(event.status());
        broadcast.sendStatus(event.status());
    }

    private void releasePending(String symbol) {
        throttle.releasePending(symbol, clock.instant()).ifPresent(this::send);
    }

    private void send(Quote quote) {
        broadcast.sendQuote(quote);
        Duration delay = Duration.between(quote.generatedAt(), Instant.now(clock));
        if (!delay.isNegative()) {
            deliveryDelay.record(delay);
        }
    }
}
