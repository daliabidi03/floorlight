package tn.esprit.floorlight.market.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;

class QuoteTest {

    private static final Instant NOW = Instant.parse("2026-10-27T14:00:00Z");

    private static Quote quote(String price, String previousClose, long sequence, Instant generatedAt) {
        return new Quote(
                "KO",
                new BigDecimal(price),
                new BigDecimal(previousClose),
                new BigDecimal(previousClose),
                new BigDecimal(price),
                new BigDecimal(previousClose),
                100,
                sequence,
                generatedAt,
                generatedAt,
                QuoteSource.SIMULATED);
    }

    @Test
    void theChangeIsMeasuredFromThePreviousClose() {
        // 91,41 − 91,18 = 0,23 ; 0,23 / 91,18 = 0,002 522 48… → 0,002522 (6 décimales, au plus proche)
        Quote quote = quote("91.41", "91.18", 1, NOW);

        assertThat(quote.change()).isEqualByComparingTo("0.23");
        assertThat(quote.changeRatio()).isEqualByComparingTo("0.002522");
    }

    @Test
    void aZeroPreviousCloseGivesNoRatio() {
        assertThat(quote("1.00", "0", 1, NOW).changeRatio()).isEqualByComparingTo("0");
    }

    @Test
    void theNewestQuoteIsTheMostRecentlyGenerated() {
        Quote earlier = quote("91.18", "91.18", 900, NOW);
        Quote later = quote("91.20", "91.18", 1, NOW.plusSeconds(1));

        // Après un redémarrage du fil sans ses dernières cotations, la séquence repart de 1.
        assertThat(later.isNewerThan(earlier)).isTrue();
        assertThat(earlier.isNewerThan(later)).isFalse();
    }

    @Test
    void atTheSameInstantTheHigherSequenceWins() {
        assertThat(quote("91.20", "91.18", 6, NOW).isNewerThan(quote("91.18", "91.18", 5, NOW)))
                .isTrue();
    }
}
