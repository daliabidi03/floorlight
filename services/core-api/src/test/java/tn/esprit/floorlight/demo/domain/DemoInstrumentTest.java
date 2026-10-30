package tn.esprit.floorlight.demo.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Pas de cotation et lots d'un instrument négocié par un client de démonstration. */
class DemoInstrumentTest {

    private static final DemoInstrument COCA_COLA =
            new DemoInstrument("KO", "EQUITY", "USD", new BigDecimal("0.01"), BigDecimal.ONE);
    private static final DemoInstrument BUND_LOT_OF_10 =
            new DemoInstrument("BUND-2030", "BOND", "EUR", new BigDecimal("0.001"), BigDecimal.TEN);

    @Test
    void aPriceIsRoundedToTheNearestTick() {
        assertThat(COCA_COLA.onTick(new BigDecimal("91.4567"))).isEqualByComparingTo("91.46");
        assertThat(COCA_COLA.onTick(new BigDecimal("0.001"))).isEqualByComparingTo("0.01");
    }

    @Test
    void aBudgetBuysWholeLotsOnly() {
        // 1 000 USD à 91,41 : 10 titres (914,10), le reste ne fait pas un titre
        assertThat(COCA_COLA.affordableQuantity(new BigDecimal("1000"), new BigDecimal("91.41")))
                .isEqualByComparingTo("10");
        // Lots de 10 obligations à 98,50 : 2 000 EUR en achètent 20, pas 20,3
        assertThat(BUND_LOT_OF_10.affordableQuantity(new BigDecimal("2000"), new BigDecimal("98.50")))
                .isEqualByComparingTo("20");
        assertThat(COCA_COLA.affordableQuantity(BigDecimal.ZERO, new BigDecimal("91.41")))
                .isZero();
        assertThat(BUND_LOT_OF_10.wholeLots(new BigDecimal("15"))).isEqualByComparingTo("10");
    }
}
