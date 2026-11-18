package tn.esprit.floorlight.challenges.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;

/** Le Sharpe quotidien d'un participant (F-ARN-03), calculé à la main. */
class DailySharpeTest {

    private static List<BigDecimal> values(String... values) {
        return Stream.of(values).map(BigDecimal::new).toList();
    }

    @Test
    void fiveDailyReturnsByHand() {
        // Rendements : +1 %, -1 %, +2 %, 0 %, +1 % → moyenne 0,6 %, écart-type 1,1402 %
        // Sharpe = 0,006 / 0,011402 × √252 = 8,354
        List<BigDecimal> daily = values("100", "101", "99.99", "101.9898", "101.9898", "103.009698");

        assertThat(DailySharpe.of(daily).orElseThrow()).isCloseTo(8.354, within(0.01));
    }

    @Test
    void lessThanFiveReturnsOrNoVariationGiveNoRatio() {
        assertThat(DailySharpe.of(values("100", "101", "102", "103", "104"))).isEmpty();
        assertThat(DailySharpe.of(values("100", "100", "100", "100", "100", "100")))
                .isEmpty();
    }
}
