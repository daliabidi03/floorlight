package tn.esprit.floorlight.market.application;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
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

    /** Dernières cotations des instruments demandés ; un symbole sans cotation est omis. */
    public List<Quote> latestQuotes(Collection<String> symbols) {
        return symbols.stream()
                .distinct()
                .map(cache::find)
                .flatMap(Optional::stream)
                .toList();
    }

    /**
     * Les plus fortes variations du jour, à la hausse comme à la baisse : par variation absolue
     * décroissante, puis par symbole, pour que la liste ne saute pas d'une cotation à l'autre.
     */
    public List<Quote> strongestMoves(int count) {
        return cache.all().stream()
                .sorted(Comparator.comparing(
                                (Quote quote) -> quote.changeRatio().abs())
                        .reversed()
                        .thenComparing(Quote::symbol))
                .limit(count)
                .toList();
    }

    public Quote latestQuote(String symbol) {
        return cache.find(symbol)
                .orElseThrow(() -> new BusinessException(
                        BusinessException.Kind.NOT_FOUND,
                        "QUOTE_NOT_FOUND",
                        "Aucune cotation connue pour le symbole " + symbol + "."));
    }
}
