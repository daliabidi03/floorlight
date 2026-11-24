package tn.esprit.floorlight.market.application;

import java.util.Optional;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.EngineMode;
import tn.esprit.floorlight.market.PriceMode;

/** Le mode du moteur, lu dans le dernier état du fil reçu par Redis (ADR-107 D2). */
@Component
class FeedEngineMode implements EngineMode {

    private final QuoteCache quotes;

    FeedEngineMode(QuoteCache quotes) {
        this.quotes = quotes;
    }

    @Override
    public Optional<PriceMode> current() {
        return quotes.status().flatMap(status -> PriceMode.ofSource(status.mode()));
    }
}
