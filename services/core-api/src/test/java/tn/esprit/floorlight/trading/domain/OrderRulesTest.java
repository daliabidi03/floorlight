package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

/** Un ordre bien formé (TRD-01) : lots entiers, cours au pas de cotation, cours selon le type. */
class OrderRulesTest {

    private static final BigDecimal TICK = new BigDecimal("0.01");
    private static final BigDecimal LOT = new BigDecimal("10");

    private static OrderTicket ticket(OrderType type, String quantity, String limit, String stop) {
        return new OrderTicket(
                "AAPL",
                OrderSide.BUY,
                type,
                new BigDecimal(quantity),
                limit == null ? null : new BigDecimal(limit),
                stop == null ? null : new BigDecimal(stop),
                TimeInForce.DAY);
    }

    @Test
    void aWellFormedStopLimitOrderPasses() {
        assertThat(OrderRules.check(ticket(OrderType.STOP_LIMIT, "30", "250.10", "250.00"), TICK, LOT))
                .isEmpty();
    }

    @Test
    void theQuantityIsAWholeNumberOfLots() {
        assertThat(OrderRules.check(ticket(OrderType.MARKET, "25", null, null), TICK, LOT))
                .hasValueSatisfying(problem -> {
                    assertThat(problem.code()).isEqualTo("QUANTITY_NOT_A_LOT_MULTIPLE");
                    assertThat(problem.detail()).contains("(10)");
                });
    }

    @Test
    void aLimitOrderNeedsALimitOnTheTick() {
        assertThat(OrderRules.check(ticket(OrderType.LIMIT, "10", null, null), TICK, LOT))
                .hasValueSatisfying(problem -> assertThat(problem.code()).isEqualTo("LIMIT_PRICE_INVALID"));
        assertThat(OrderRules.check(ticket(OrderType.LIMIT, "10", "250.005", null), TICK, LOT))
                .hasValueSatisfying(problem -> assertThat(problem.detail()).contains("(0,01)"));
    }

    @Test
    void aStopOrderNeedsAPositiveThreshold() {
        assertThat(OrderRules.check(ticket(OrderType.STOP, "10", null, "0"), TICK, LOT))
                .hasValueSatisfying(problem -> assertThat(problem.code()).isEqualTo("STOP_PRICE_INVALID"));
    }
}
