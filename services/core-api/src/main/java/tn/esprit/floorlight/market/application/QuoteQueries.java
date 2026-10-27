package tn.esprit.floorlight.market.application;

import java.util.List;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.shared.BusinessException;

/** Lecture des dernières cotations (UI-06), réservée à la permission market:read. */
@Service
public class QuoteQueries {

    private final QuoteCache cache;

    QuoteQueries(QuoteCache cache) {
        this.cache = cache;
    }

    public List<Quote> latestQuotes() {
        return cache.all();
    }

    public Quote latestQuote(String symbol) {
        return cache.find(symbol)
                .orElseThrow(() -> new BusinessException(
                        BusinessException.Kind.NOT_FOUND,
                        "QUOTE_NOT_FOUND",
                        "Aucune cotation connue pour le symbole " + symbol + "."));
    }
}
