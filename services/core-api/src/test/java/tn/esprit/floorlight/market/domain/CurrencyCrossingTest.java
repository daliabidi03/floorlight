package tn.esprit.floorlight.market.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

/** Taux de change croisés (ADR-012 D2) : exemples calculés à la main (docs/formules.md, F-TRD-01). */
class CurrencyCrossingTest {

    private static final Instant NOW = Instant.parse("2026-10-28T14:00:00Z");
    private static final Instant EARLIER = Instant.parse("2026-10-25T23:00:00Z");

    private static Quote pair(String symbol, String price, QuoteSource source, Instant quotedAt) {
        BigDecimal value = new BigDecimal(price);
        return new Quote(symbol, value, value, value, value, value, 0, 1, quotedAt, quotedAt, source);
    }

    private static final Map<String, Quote> QUOTES = Map.of(
            "EURUSD", pair("EURUSD", "1.11300", QuoteSource.REAL_DELAYED, NOW),
            "USDTND", pair("USDTND", "2.9997", QuoteSource.REAL_DELAYED, EARLIER),
            "USDJPY", pair("USDJPY", "157.888", QuoteSource.SIMULATED, NOW));

    private static Optional<CrossedRate> rate(String from, String to) {
        return CurrencyCrossing.rate(from, to, NOW, symbol -> Optional.ofNullable(QUOTES.get(symbol)));
    }

    @Test
    void theSameCurrencyIsWorthOne() {
        assertThat(rate("TND", "TND")).hasValueSatisfying(crossed -> {
            assertThat(crossed.rate()).isEqualByComparingTo("1");
            assertThat(crossed.pairs()).isEmpty();
        });
    }

    @Test
    void aDirectPairGivesItsPrice() {
        assertThat(rate("EUR", "USD")).hasValueSatisfying(crossed -> {
            assertThat(crossed.rate()).isEqualByComparingTo("1.11300");
            assertThat(crossed.pairs()).containsExactly("EURUSD");
        });
    }

    @Test
    void theInversePairIsDividedIntoOne() {
        // 1 / 1,113 = 0,898 472 596 6… → 0,8984725966 (10 décimales)
        assertThat(rate("USD", "EUR")).hasValueSatisfying(crossed -> {
            assertThat(crossed.rate()).isEqualByComparingTo("0.8984725966");
            assertThat(crossed.pairs()).containsExactly("EURUSD");
        });
    }

    @Test
    void twoCurrenciesWithoutPairAreCrossedThroughTheDollar() {
        // EUR → TND = 1,113 × 2,9997 = 3,338 666 1 ; daté de la cotation la plus ancienne (BCT)
        assertThat(rate("EUR", "TND")).hasValueSatisfying(crossed -> {
            assertThat(crossed.rate()).isEqualByComparingTo("3.3386661");
            assertThat(crossed.pairs()).containsExactly("EURUSD", "USDTND");
            assertThat(crossed.quotedAt()).isEqualTo(EARLIER);
            assertThat(crossed.source()).isEqualTo(QuoteSource.REAL_DELAYED);
        });
    }

    @Test
    void aSimulatedLegMakesTheWholeRateSimulated() {
        // EUR → JPY = 1,113 × 157,888 = 175,729 344 : la paire USD/JPY est simulée
        assertThat(rate("EUR", "JPY")).hasValueSatisfying(crossed -> {
            assertThat(crossed.rate()).isEqualByComparingTo("175.729344");
            assertThat(crossed.source()).isEqualTo(QuoteSource.SIMULATED);
        });
    }

    @Test
    void withoutAQuoteTheRateIsUnknown() {
        assertThat(rate("GBP", "EUR")).isEmpty();
    }
}
