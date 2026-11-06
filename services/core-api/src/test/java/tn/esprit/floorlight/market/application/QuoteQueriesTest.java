package tn.esprit.floorlight.market.application;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteSource;

/** Un classement ne fait jamais passer une variation simulée pour une variation réelle (règle d'or 19). */
class QuoteQueriesTest {

    private static final Instant NOW = Instant.parse("2026-11-06T10:00:00Z");

    private final QuoteCache cache = new QuoteCache();
    private final QuoteQueries queries = new QuoteQueries(cache);

    private void quote(String symbol, String price, QuoteSource source) {
        BigDecimal previousClose = new BigDecimal("100");
        cache.update(new Quote(
                symbol,
                new BigDecimal(price),
                previousClose,
                previousClose,
                previousClose,
                previousClose,
                0,
                1,
                NOW,
                NOW,
                source));
    }

    private List<String> strongestSymbols() {
        return queries.strongestMoves(5).stream().map(Quote::symbol).toList();
    }

    @Test
    void a_simulated_move_stays_out_of_a_ranking_of_real_quotes() {
        quote("KO", "103", QuoteSource.REAL_DELAYED);
        quote("UST-2035", "99", QuoteSource.COMPUTED_FROM_CURVE);
        quote("APP", "131", QuoteSource.SIMULATED);

        assertThat(strongestSymbols()).containsExactly("KO", "UST-2035");
    }

    @Test
    void in_simulated_mode_the_ranking_keeps_every_quote() {
        quote("KO", "103", QuoteSource.SIMULATED);
        quote("APP", "131", QuoteSource.SIMULATED);

        assertThat(strongestSymbols()).containsExactly("APP", "KO");
    }
}
