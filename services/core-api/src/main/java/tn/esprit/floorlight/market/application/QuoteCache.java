package tn.esprit.floorlight.market.application;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.domain.MarketFeedStatus;
import tn.esprit.floorlight.market.domain.Quote;

/**
 * Dernière cotation de chaque instrument, en mémoire (ADR-002 D5). Lue par l'API et, en Phase 4,
 * par le déclenchement des ordres en attente. Une cotation plus ancienne que celle connue est ignorée
 * (deux messages peuvent se croiser au redémarrage).
 */
@Component
public class QuoteCache {

    private final Map<String, Quote> quotes = new ConcurrentHashMap<>();
    private final AtomicReference<MarketFeedStatus> status = new AtomicReference<>();

    /** Garde la cotation si elle est plus récente ; vrai si elle a été gardée. */
    public boolean update(Quote quote) {
        boolean[] isKept = {false};
        quotes.compute(quote.symbol(), (symbol, known) -> {
            if (known == null || quote.isNewerThan(known)) {
                isKept[0] = true;
                return quote;
            }
            return known;
        });
        return isKept[0];
    }

    public Optional<Quote> find(String symbol) {
        return Optional.ofNullable(quotes.get(symbol));
    }

    public List<Quote> all() {
        return quotes.values().stream()
                .sorted(Comparator.comparing(Quote::symbol))
                .toList();
    }

    public void updateStatus(MarketFeedStatus feedStatus) {
        status.set(feedStatus);
    }

    public Optional<MarketFeedStatus> status() {
        return Optional.ofNullable(status.get());
    }
}
