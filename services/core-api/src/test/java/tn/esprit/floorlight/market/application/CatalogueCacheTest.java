package tn.esprit.floorlight.market.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.domain.InstrumentSource;

/** Le cache du catalogue garde la dernière lecture réussie (ADR-012 D6). */
class CatalogueCacheTest {

    private static final InstrumentTerms APPLE = new InstrumentTerms(
            "AAPL", "Apple Inc.", "EQUITY", "NASDAQ", "USD", new BigDecimal("0.01"), BigDecimal.ONE, true);
    private static final InstrumentTerms GOLD = new InstrumentTerms(
            "XAUUSD", "Or", "COMMODITY", "COMEX", "USD", new BigDecimal("0.1"), BigDecimal.ONE, true);

    /** Rend les réponses prévues dans l'ordre ; une réponse vide simule une panne. */
    private static final class ScriptedSource implements InstrumentSource {

        private final Deque<List<InstrumentTerms>> answers = new ArrayDeque<>();

        @Override
        public List<InstrumentTerms> fetchAll() {
            List<InstrumentTerms> next = answers.removeFirst();
            if (next.isEmpty()) {
                throw new InstrumentSourceUnavailable("market-engine absent", null);
            }
            return next;
        }
    }

    @Test
    void theCatalogueIsEmptyUntilTheFirstSuccessfulRead() {
        ScriptedSource source = new ScriptedSource();
        source.answers.add(List.of());
        CatalogueCache cache = new CatalogueCache(source);

        cache.refresh();

        assertThat(cache.all()).isEmpty();
        assertThat(cache.find("AAPL")).isEmpty();
    }

    @Test
    void theLastCatalogueIsServedWhileTheEngineIsDown() {
        ScriptedSource source = new ScriptedSource();
        source.answers.add(List.of(GOLD, APPLE));
        source.answers.add(List.of());
        CatalogueCache cache = new CatalogueCache(source);

        cache.refresh();
        cache.refresh();

        assertThat(cache.all()).containsExactly(APPLE, GOLD);
        assertThat(cache.find("XAUUSD")).contains(GOLD);
    }
}
