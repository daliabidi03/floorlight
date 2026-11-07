package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.trading.domain.LiveLedger.Fill;

/** Le compte d'une stratégie en direct (F-EXT-08), avec des exemples calculés à la main. */
class LiveLedgerTest {

    private static final BigDecimal CAPITAL = new BigDecimal("1000");

    private static BigDecimal amount(String value) {
        return new BigDecimal(value);
    }

    private static Fill buy(String quantity, String price, String fee) {
        BigDecimal notional = amount(quantity).multiply(amount(price));
        return new Fill(true, amount(quantity), amount(price), notional, amount(fee));
    }

    private static Fill sell(String quantity, String price, String fee) {
        BigDecimal notional = amount(quantity).multiply(amount(price));
        return new Fill(false, amount(quantity), amount(price), notional, amount(fee));
    }

    @Test
    void beforeAnyOrderItHoldsTheCapital() {
        LiveLedger ledger = LiveLedger.of(CAPITAL, List.of());

        assertThat(ledger.cash()).isEqualByComparingTo("1000");
        assertThat(ledger.quantity()).isZero();
        assertThat(ledger.entryPrice()).isEmpty();
        assertThat(ledger.hasEntered()).isFalse();
    }

    @Test
    void aPurchasePaysItsAmountAndItsFee() {
        // 5 × 100 = 500, 1 de frais : il reste 499
        LiveLedger ledger = LiveLedger.of(CAPITAL, List.of(buy("5", "100", "1")));

        assertThat(ledger.cash()).isEqualByComparingTo("499");
        assertThat(ledger.quantity()).isEqualByComparingTo("5");
        assertThat(ledger.entryPrice())
                .hasValueSatisfying(price -> assertThat(price).isEqualByComparingTo("100"));
        assertThat(ledger.hasEntered()).isTrue();
    }

    @Test
    void itsValueIsTheCashAndThePositionAtThatPrice() {
        LiveLedger ledger = LiveLedger.of(CAPITAL, List.of(buy("5", "100", "1")));

        // 499 + 5 × 110 = 1 049
        assertThat(ledger.valueAt(amount("110"))).isEqualByComparingTo("1049");
    }

    @Test
    void twoPurchasesAverageTheirPrices() {
        // (2 × 100 + 3 × 110) / 5 = 106
        LiveLedger ledger = LiveLedger.of(CAPITAL, List.of(buy("2", "100", "0"), buy("3", "110", "0")));

        assertThat(ledger.entryPrice())
                .hasValueSatisfying(price -> assertThat(price).isEqualByComparingTo("106"));
    }

    @Test
    void aSaleBringsTheMoneyBackMinusItsFee() {
        // 499 + 5 × 120 − 2 = 1 097
        LiveLedger ledger = LiveLedger.of(CAPITAL, List.of(buy("5", "100", "1"), sell("5", "120", "2")));

        assertThat(ledger.cash()).isEqualByComparingTo("1097");
        assertThat(ledger.quantity()).isZero();
        assertThat(ledger.entryPrice()).isEmpty();
        assertThat(ledger.hasEntered()).isTrue();
    }
}
