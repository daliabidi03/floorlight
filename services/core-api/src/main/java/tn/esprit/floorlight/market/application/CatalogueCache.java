package tn.esprit.floorlight.market.application;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.domain.InstrumentSource;

/**
 * Catalogue des instruments en mémoire (ADR-012 D6), relu chaque minute auprès de market-engine.
 * Si market-engine ne répond pas, le dernier catalogue lu reste servi ; avant la première lecture
 * réussie, le catalogue est vide et un ordre est refusé avec une explication.
 */
@Component
class CatalogueCache implements InstrumentCatalogue {

    private static final Logger LOGGER = LoggerFactory.getLogger(CatalogueCache.class);

    private final InstrumentSource source;
    private final AtomicReference<Map<String, InstrumentTerms>> instruments = new AtomicReference<>(Map.of());

    CatalogueCache(InstrumentSource source) {
        this.source = source;
    }

    @Scheduled(fixedDelayString = "${floorlight.market-engine.catalogue-refresh:1m}")
    void refresh() {
        try {
            List<InstrumentTerms> fetched = source.fetchAll();
            instruments.set(fetched.stream()
                    .collect(Collectors.toUnmodifiableMap(InstrumentTerms::symbol, Function.identity())));
        } catch (InstrumentSource.InstrumentSourceUnavailable failure) {
            LOGGER.warn("catalogue non relu, le précédent reste servi : {}", failure.getMessage());
        }
    }

    @Override
    public Optional<InstrumentTerms> find(String symbol) {
        return Optional.ofNullable(instruments.get().get(symbol));
    }

    @Override
    public List<InstrumentTerms> all() {
        return instruments.get().values().stream()
                .sorted(Comparator.comparing(InstrumentTerms::symbol))
                .toList();
    }
}
