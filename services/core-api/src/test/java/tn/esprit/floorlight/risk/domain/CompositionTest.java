package tn.esprit.floorlight.risk.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

/** L'état juste avant une exécution, reconstruit à partir de celui d'après (RSK-04). */
class CompositionTest {

    private static final Composition.Holding APPLE =
            new Composition.Holding("AAPL", "EQUITY", "USD", new BigDecimal("10"), new BigDecimal("1000"));
    private static final Composition.Holding GOLD =
            new Composition.Holding("XAU", "COMMODITY", "USD", new BigDecimal("1"), new BigDecimal("2000"));

    @Test
    void anotherQuantityReplacesTheLineOfThatInstrumentOnly() {
        Composition after = new Composition("USD", new BigDecimal("7000"), List.of(APPLE, GOLD));

        Composition before = after.with(
                new Composition.Holding("AAPL", "EQUITY", "USD", new BigDecimal("4"), new BigDecimal("400")),
                new BigDecimal("7600"));

        // 7 600 + 400 + 2 000 = 10 000 ; Apple 400 / 10 000 = 4 %
        assertThat(before.totalValue()).isEqualByComparingTo("10000");
        assertThat(before.positionWeight("AAPL")).isEqualByComparingTo("0.04");
        assertThat(before.positionWeight("XAU")).isEqualByComparingTo("0.2");
        assertThat(before.holdings()).hasSize(2);
    }

    @Test
    void aZeroQuantityRemovesTheLine() {
        Composition after = new Composition("USD", new BigDecimal("9000"), List.of(APPLE));

        Composition before = after.with(
                new Composition.Holding("AAPL", "EQUITY", "USD", BigDecimal.ZERO, BigDecimal.ZERO),
                new BigDecimal("10000"));

        assertThat(before.holdings()).isEmpty();
        assertThat(before.investedShare()).isEqualByComparingTo("0");
        assertThat(before.totalValue()).isEqualByComparingTo("10000");
    }

    @Test
    void aNewInstrumentIsAdded() {
        Composition before = new Composition("USD", new BigDecimal("10000"), List.of());

        Composition after = before.with(APPLE, new BigDecimal("9000"));

        // 1 000 / 10 000 = 10 %
        assertThat(after.positionWeight("AAPL")).isEqualByComparingTo("0.1");
        assertThat(after.investedShare()).isEqualByComparingTo("0.1");
    }
}
