package tn.esprit.floorlight.market.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.Test;

/** Au plus 4 cotations par seconde et par symbole vers le navigateur (ADR-002 D5). */
class QuoteThrottleTest {

    private static final Instant NOW = Instant.parse("2026-10-27T14:00:00Z");
    private final QuoteThrottle throttle = new QuoteThrottle(Duration.ofMillis(250));

    static Quote quote(String symbol, long sequence) {
        BigDecimal price = new BigDecimal("91.18");
        return new Quote(symbol, price, price, price, price, price, 0, sequence, NOW, NOW, QuoteSource.SIMULATED);
    }

    @Test
    void theFirstQuoteOfASymbolLeavesAtOnce() {
        assertThat(throttle.offer(quote("KO", 1), NOW)).isInstanceOf(QuoteThrottle.Decision.SendNow.class);
    }

    @Test
    void aQuoteArrivingTooEarlyWaitsForTheEndOfTheInterval() {
        throttle.offer(quote("KO", 1), NOW);

        QuoteThrottle.Decision decision = throttle.offer(quote("KO", 2), NOW.plusMillis(100));

        assertThat(decision).isEqualTo(new QuoteThrottle.Decision.Deferred(NOW.plusMillis(250), false));
    }

    @Test
    void onlyTheMostRecentPendingQuoteIsSent() {
        throttle.offer(quote("KO", 1), NOW);
        throttle.offer(quote("KO", 2), NOW.plusMillis(100));

        QuoteThrottle.Decision third = throttle.offer(quote("KO", 3), NOW.plusMillis(200));

        assertThat(third).isEqualTo(new QuoteThrottle.Decision.Deferred(NOW.plusMillis(250), true));
        assertThat(throttle.releasePending("KO", NOW.plusMillis(250)))
                .hasValueSatisfying(sent -> assertThat(sent.sequence()).isEqualTo(3));
        assertThat(throttle.releasePending("KO", NOW.plusMillis(260))).isEmpty();
    }

    @Test
    void symbolsAreThrottledIndependently() {
        throttle.offer(quote("KO", 1), NOW);

        assertThat(throttle.offer(quote("JPM", 1), NOW.plusMillis(10)))
                .isInstanceOf(QuoteThrottle.Decision.SendNow.class);
    }

    @Test
    void afterTheIntervalAQuoteLeavesAtOnceAgain() {
        throttle.offer(quote("KO", 1), NOW);

        assertThat(throttle.offer(quote("KO", 2), NOW.plusMillis(250)))
                .isInstanceOf(QuoteThrottle.Decision.SendNow.class);
    }
}
