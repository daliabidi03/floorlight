package tn.esprit.floorlight.market.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.ReplayedQuotes;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteReceived;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.shared.DemoReplayProfile;

/**
 * Les cours rejoués deviennent des cotations comme celles de market-engine : même événement,
 * donc même cache, mêmes ordres en attente, mêmes protections (ADR-017).
 */
@Component
@Profile(DemoReplayProfile.NAME)
class ReplayedQuotesRelay implements ReplayedQuotes {

    private final ApplicationEventPublisher events;
    private final Map<String, Long> sequences = new ConcurrentHashMap<>();

    ReplayedQuotesRelay(ApplicationEventPublisher events) {
        this.events = events;
    }

    @Override
    public void publish(
            String symbol,
            BigDecimal price,
            BigDecimal previousClose,
            BigDecimal open,
            BigDecimal high,
            BigDecimal low,
            long volume,
            Instant quotedAt) {
        long sequence = sequences.merge(symbol, 1L, Long::sum);
        // Générée à l'instant rejoué : les cotations rejouées se suivent dans l'ordre du temps
        events.publishEvent(new QuoteReceived(new Quote(
                symbol,
                price,
                previousClose,
                open,
                high,
                low,
                volume,
                sequence,
                quotedAt,
                quotedAt,
                QuoteSource.HISTORICAL_REPLAY)));
    }
}
