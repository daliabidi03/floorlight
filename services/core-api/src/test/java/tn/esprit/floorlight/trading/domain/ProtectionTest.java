package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Stop-loss, take-profit et stop suiveur : exemples calculés à la main (docs/formules.md, F-TRD-12). */
class ProtectionTest {

    private static final Instant NOW = Instant.parse("2026-10-28T14:00:00Z");

    private static BigDecimal price(String value) {
        return new BigDecimal(value);
    }

    private static Protection active(String stopLoss, String takeProfit, String trailing, String lastPrice) {
        ProtectionLevels levels = new ProtectionLevels(
                stopLoss == null ? null : price(stopLoss),
                takeProfit == null ? null : price(takeProfit),
                trailing == null ? null : price(trailing));
        return Protection.onPosition(
                UUID.randomUUID(), UUID.randomUUID(), UUID.randomUUID(), "AAPL", levels, price(lastPrice), NOW);
    }

    @Test
    void aTakeProfitAloneGuardsNoLoss() {
        Protection target = active(null, "150", null, "100");

        assertThat(target.guardedLossesBetween(NOW.minusSeconds(60), NOW.plusSeconds(60)))
                .isFalse();
    }

    @Test
    void aStopLossGuardsLossesFromItsCreationOnly() {
        Protection stop = active("90", null, null, "100");

        assertThat(stop.guardedLossesBetween(NOW.minusSeconds(60), NOW.plusSeconds(60)))
                .isTrue();
        assertThat(stop.guardedLossesBetween(NOW.minusSeconds(120), NOW.minusSeconds(60)))
                .isFalse();
    }

    @Test
    void aStopLossSellsWhenThePriceFallsToIt() {
        Protection protection = active("95", null, null, "100");

        assertThat(protection.observe(price("95.01"), NOW)).isEmpty();
        assertThat(protection.observe(price("95"), NOW)).contains(OrderSource.STOP_LOSS);
    }

    @Test
    void aTakeProfitSellsWhenThePriceRisesToIt() {
        Protection protection = active(null, "120", null, "100");

        assertThat(protection.observe(price("119.99"), NOW)).isEmpty();
        assertThat(protection.observe(price("120"), NOW)).contains(OrderSource.TAKE_PROFIT);
    }

    @Test
    void aTrailingStopFollowsTheHighestPriceThenSells() {
        // 5 % sous le plus haut : départ 100 → seuil 95 ; plus haut 110 → seuil 104,50 ; 105 ne
        // déclenche pas ; 104,50 déclenche
        Protection protection = active(null, null, "0.05", "100");
        assertThat(protection.trailingStopPrice())
                .hasValueSatisfying(stop -> assertThat(stop).isEqualByComparingTo("95"));

        assertThat(protection.observe(price("110"), NOW)).isEmpty();
        assertThat(protection.trailingStopPrice())
                .hasValueSatisfying(stop -> assertThat(stop).isEqualByComparingTo("104.5"));
        assertThat(protection.observe(price("105"), NOW)).isEmpty();
        assertThat(protection.trailingPeak())
                .hasValueSatisfying(peak -> assertThat(peak).isEqualByComparingTo("110"));
        assertThat(protection.observe(price("104.5"), NOW)).contains(OrderSource.TRAILING_STOP);
    }

    @Test
    void theStopsComeBeforeTheTarget() {
        // Écart brutal : un cours sous le stop-loss déclenche le stop, jamais l'objectif
        Protection protection = active("90", "120", "0.10", "100");

        assertThat(protection.observe(price("89"), NOW)).contains(OrderSource.STOP_LOSS);
    }

    @Test
    void aProtectionPlacedWithAnOrderWaitsForThePosition() {
        Protection protection = Protection.withOrder(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                "AAPL",
                new ProtectionLevels(null, null, price("0.05")),
                UUID.randomUUID(),
                NOW);

        assertThat(protection.observe(price("1"), NOW)).isEmpty();

        protection.activate(price("200"), NOW);
        assertThat(protection.status()).isEqualTo(ProtectionStatus.ACTIVE);
        assertThat(protection.trailingStopPrice())
                .hasValueSatisfying(stop -> assertThat(stop).isEqualByComparingTo("190"));
    }

    @Test
    void levelsMustMakeSenseAgainstTheLastPrice() {
        assertThat(new ProtectionLevels(price("101"), null, null).check(price("100")))
                .hasValueSatisfying(problem -> assertThat(problem.code()).isEqualTo("STOP_LOSS_ABOVE_PRICE"));
        assertThat(new ProtectionLevels(null, price("99"), null).check(price("100")))
                .hasValueSatisfying(problem -> assertThat(problem.code()).isEqualTo("TAKE_PROFIT_BELOW_PRICE"));
        assertThat(new ProtectionLevels(null, null, price("0.8")).check(price("100")))
                .hasValueSatisfying(problem -> assertThat(problem.code()).isEqualTo("TRAILING_OUT_OF_RANGE"));
        assertThat(new ProtectionLevels(null, null, null).check(price("100")))
                .hasValueSatisfying(problem -> assertThat(problem.code()).isEqualTo("PROTECTION_EMPTY"));
        assertThat(new ProtectionLevels(price("95"), price("120"), price("0.05")).check(price("100")))
                .isEmpty();
    }

    @Test
    void theRefusalWritesTheLastPriceTheFrenchWay() {
        assertThat(new ProtectionLevels(price("9999"), null, null).check(price("1092.10")))
                .hasValueSatisfying(problem -> assertThat(problem.detail())
                        .isEqualTo("Le stop-loss doit être positif et sous le dernier cours (1\u202f092,10)."));
    }
}
