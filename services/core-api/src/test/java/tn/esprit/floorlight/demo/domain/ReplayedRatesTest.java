package tn.esprit.floorlight.demo.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Taux de change des clients de démonstration, au dernier prix rejoué des paires. */
class ReplayedRatesTest {

    private final ReplayedRates rates = new ReplayedRates(Map.of(
            "EURUSD", new BigDecimal("1.10"),
            "USDTND", new BigDecimal("3.00"),
            "USDJPY", new BigDecimal("150")));

    @Test
    void aPairIsReadDirectlyOrInverted() {
        assertThat(rates.rate("EUR", "USD"))
                .hasValueSatisfying(rate -> assertThat(rate).isEqualByComparingTo("1.10"));
        // 1 TND = 1/3 USD
        assertThat(rates.rate("TND", "USD"))
                .hasValueSatisfying(rate -> assertThat(rate).isEqualByComparingTo("0.3333333333333333"));
        assertThat(rates.rate("USD", "USD")).hasValue(BigDecimal.ONE);
    }

    @Test
    void twoCurrenciesWithoutAPairAreCrossedThroughTheDollar() {
        // 1 TND = 1/3 USD = 50 JPY
        assertThat(rates.rate("TND", "JPY"))
                .hasValueSatisfying(
                        rate -> assertThat(rate).isCloseTo(new BigDecimal("50"), within(new BigDecimal("1e-9"))));
        assertThat(rates.rate("TND", "BRL")).isEmpty();
    }
}
