package tn.esprit.floorlight.portfolio.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Arrondi d'un montant aux décimales de sa devise : exemples calculés à la main (docs/formules.md, F-TRD-03). */
class ReferenceCurrencyTest {

    @Test
    void eachCurrencyKeepsItsOfficialDecimals() {
        assertThat(ReferenceCurrency.USD.minorUnits()).isEqualTo(2);
        assertThat(ReferenceCurrency.JPY.minorUnits()).isZero();
        assertThat(ReferenceCurrency.TND.minorUnits()).isEqualTo(3);
    }

    @Test
    void aHalfIsRoundedToTheEvenNeighbour() {
        // 2 500,505 USD : le chiffre gardé (0) est pair → 2 500,50 ; 2 500,515 → 2 500,52
        assertThat(ReferenceCurrency.USD.round(new BigDecimal("2500.505"))).isEqualTo(new BigDecimal("2500.50"));
        assertThat(ReferenceCurrency.USD.round(new BigDecimal("2500.515"))).isEqualTo(new BigDecimal("2500.52"));
        // 1 000 000,5 JPY → 1 000 000 ; 1 000 001,5 JPY → 1 000 002
        assertThat(ReferenceCurrency.JPY.round(new BigDecimal("1000000.5"))).isEqualTo(new BigDecimal("1000000"));
        assertThat(ReferenceCurrency.JPY.round(new BigDecimal("1000001.5"))).isEqualTo(new BigDecimal("1000002"));
        // 9,7505 TND → 9,750 (le millime)
        assertThat(ReferenceCurrency.TND.round(new BigDecimal("9.7505"))).isEqualTo(new BigDecimal("9.750"));
    }
}
