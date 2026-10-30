package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Montants de la période : additionnés devise par devise, jamais entre devises (ADM-11). */
class CurrencyVolumeTest {

    @Test
    void eachCurrencyIsAddedAlone() {
        LocalDate monday = LocalDate.of(2026, 10, 26);
        List<CurrencyVolume> totals = CurrencyVolume.totalsOf(List.of(
                new DayVolume(monday, "USD", 3, new BigDecimal("1500.10")),
                new DayVolume(monday, "TND", 1, new BigDecimal("320.500")),
                new DayVolume(monday.plusDays(1), "USD", 2, new BigDecimal("499.90"))));

        assertThat(totals)
                .containsExactly(
                        new CurrencyVolume("TND", 1, new BigDecimal("320.500")),
                        new CurrencyVolume("USD", 5, new BigDecimal("2000.00")));
    }
}
