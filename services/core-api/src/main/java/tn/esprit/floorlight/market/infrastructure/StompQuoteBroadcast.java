package tn.esprit.floorlight.market.infrastructure;

import java.time.Instant;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteBroadcast;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.market.domain.RealDelayedState;
import tn.esprit.floorlight.market.domain.ReplayProgress;

/**
 * Envoi aux navigateurs abonnés (STOMP, ADR-002 D4) :
 * {@code /topic/quotes/<SYMBOLE>} pour chaque cotation, {@code /topic/market-status} pour l'état du
 * fil. Le contenu d'une cotation est le même que celui de {@code GET /api/v1/quotes} (vérifié par
 * un test) : l'interface utilise un seul type, généré depuis le contrat OpenAPI.
 */
@Component
class StompQuoteBroadcast implements QuoteBroadcast {

    static final String QUOTES_TOPIC = "/topic/quotes/";
    static final String STATUS_TOPIC = "/topic/market-status";

    private final SimpMessagingTemplate messaging;

    StompQuoteBroadcast(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    @Override
    public void sendQuote(Quote quote) {
        messaging.convertAndSend(QUOTES_TOPIC + quote.symbol(), QuotePayload.of(quote));
    }

    @Override
    public void sendStatus(MarketFeedStatus status) {
        messaging.convertAndSend(STATUS_TOPIC, MarketStatusPayload.of(status));
    }

    /** Même forme que {@code QuoteResponse} de l'API REST. */
    record QuotePayload(
            String symbol,
            String price,
            String previousClose,
            String open,
            String high,
            String low,
            String change,
            String changeRatio,
            long volume,
            long sequence,
            Instant generatedAt,
            Instant quotedAt,
            QuoteSource source,
            Instant feedInterruptedSince) {

        static QuotePayload of(Quote quote) {
            return new QuotePayload(
                    quote.symbol(),
                    quote.price().toPlainString(),
                    quote.previousClose().toPlainString(),
                    quote.open().toPlainString(),
                    quote.high().toPlainString(),
                    quote.low().toPlainString(),
                    quote.change().toPlainString(),
                    quote.changeRatio().toPlainString(),
                    quote.volume(),
                    quote.sequence(),
                    quote.generatedAt(),
                    quote.quotedAt(),
                    quote.source(),
                    quote.feedInterruptedSince());
        }
    }

    /** Même forme que la réponse de {@code GET /api/v1/market/status} (market-engine). */
    record MarketStatusPayload(
            String mode,
            QuoteSource source,
            boolean isSessionScheduleEnforced,
            int tickIntervalMs,
            Instant heartbeatAt,
            ReplayProgress replay,
            RealDelayedState realDelayed) {

        static MarketStatusPayload of(MarketFeedStatus status) {
            return new MarketStatusPayload(
                    status.mode(),
                    status.source(),
                    status.isSessionScheduleEnforced(),
                    status.tickIntervalMs(),
                    status.heartbeatAt(),
                    status.replay(),
                    status.realDelayed());
        }
    }
}
