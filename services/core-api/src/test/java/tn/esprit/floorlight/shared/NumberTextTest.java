package tn.esprit.floorlight.shared;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Nombres écrits à la française dans les messages (CLAUDE.md §3). */
class NumberTextTest {

    @Test
    void aPriceKeepsItsDecimalsWithAFrenchCommaAndThousandsSpace() {
        assertThat(NumberText.of(new BigDecimal("1092.10"))).isEqualTo("1 092,10");
        assertThat(NumberText.of(new BigDecimal("3450"))).isEqualTo("3 450");
    }

    @Test
    void aCompactNumberDropsUselessZeros() {
        assertThat(NumberText.compact(new BigDecimal("5.00000000"))).isEqualTo("5");
        assertThat(NumberText.compact(new BigDecimal("0.0100"))).isEqualTo("0,01");
        assertThat(NumberText.compact(new BigDecimal("1000"))).isEqualTo("1 000");
    }

    @Test
    void aShareIsWrittenAsAFrenchPercentage() {
        assertThat(NumberText.percent(new BigDecimal("0.3249"), 1)).isEqualTo("32,5\u202f%");
        assertThat(NumberText.percent(new BigDecimal("0.4"), 0)).isEqualTo("40\u202f%");
        assertThat(NumberText.percent(new BigDecimal("0.00125"), 2)).isEqualTo("0,12\u202f%");
    }

    @Test
    void aThresholdKeepsOnlyItsUsefulDecimals() {
        assertThat(NumberText.compactPercent(new BigDecimal("0.4000"))).isEqualTo("40\u202f%");
        assertThat(NumberText.compactPercent(new BigDecimal("0.0250"))).isEqualTo("2,5\u202f%");
        assertThat(NumberText.compactPercent(new BigDecimal("0.1234"))).isEqualTo("12,34\u202f%");
    }
}
