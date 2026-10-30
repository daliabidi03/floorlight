package tn.esprit.floorlight.admin.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** Performance d'un client, F-ADM-01 (docs/formules.md) : l'exemple calculé à la main. */
class ClientPerformanceTest {

    private static final UsdRates RATES = currency -> Optional.ofNullable(
            Map.of("USD", new BigDecimal("1"), "TND", new BigDecimal("0.32")).get(currency));
    private static final Instant LOGIN = Instant.parse("2026-10-20T09:00:00Z");
    private static final Instant LAST_ORDER = Instant.parse("2026-10-28T14:30:00Z");

    private static ClientPerformance.Client client() {
        return new ClientPerformance.Client(
                UUID.randomUUID(), "Démo Prudent 001", true, "ACTIVE", LOGIN, 12, LAST_ORDER, 1);
    }

    private static ClientPortfolio portfolio(String currency, String capital, String value) {
        BigDecimal initialCapital = new BigDecimal(capital);
        BigDecimal totalValue = new BigDecimal(value);
        return new ClientPortfolio(
                UUID.randomUUID(),
                "P " + currency,
                currency,
                initialCapital,
                totalValue,
                totalValue.subtract(initialCapital),
                true,
                2);
    }

    @Test
    void portfoliosInSeveralCurrenciesAreAddedInDollarsAtTheRateOfTheMoment() {
        // 10 000 → 11 000 USD ; 100 000 → 95 000 TND à 0,32 USD : 32 000 → 30 400 USD
        ClientPerformance performance = ClientPerformance.of(
                client(), List.of(portfolio("USD", "10000", "11000"), portfolio("TND", "100000", "95000")), RATES);

        assertThat(performance.totalValueUsd()).isEqualByComparingTo("41400.00");
        assertThat(performance.capitalUsd()).isEqualByComparingTo("42000.00");
        assertThat(performance.profitUsd()).isEqualByComparingTo("-600.00");
        // −600 / 42 000 = −0,0142857… → −0,0143
        assertThat(performance.returnRatio()).isEqualByComparingTo("-0.0143");
        assertThat(performance.isValuationComplete()).isTrue();
    }

    @Test
    void aPortfolioWithoutARateToTheDollarIsLeftOutAndSaid() {
        ClientPerformance performance = ClientPerformance.of(
                client(), List.of(portfolio("USD", "10000", "11000"), portfolio("EUR", "50000", "52000")), RATES);

        assertThat(performance.totalValueUsd()).isEqualByComparingTo("11000.00");
        assertThat(performance.returnRatio()).isEqualByComparingTo("0.1000");
        assertThat(performance.isValuationComplete()).isFalse();
    }

    @Test
    void aClientWithoutPortfolioHasNoReturnAndHisLastActivityIsHisLatestTrace() {
        ClientPerformance performance = ClientPerformance.of(client(), List.of(), RATES);

        assertThat(performance.returnRatio()).isNull();
        assertThat(performance.totalValueUsd()).isEqualByComparingTo("0.00");
        assertThat(performance.lastActivityAt()).isEqualTo(LAST_ORDER);
        assertThat(performance.recentOrders()).isEqualTo(12);
    }

    @Test
    void aPortfolioReturnIsItsProfitOverItsCapital() {
        assertThat(portfolio("TND", "100000", "95000").returnRatio()).contains(new BigDecimal("-0.0500"));
        assertThat(portfolio("USD", "0", "0").returnRatio()).isEmpty();
    }
}
