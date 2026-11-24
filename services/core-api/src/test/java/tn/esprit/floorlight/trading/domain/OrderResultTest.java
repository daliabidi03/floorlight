package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.market.LatestPrice;

/** Résultat d'un ordre (EXT-76, F-TRD-15) : exemples calculés à la main. */
class OrderResultTest {

    private static final Instant NOW = Instant.parse("2026-11-11T14:00:00Z");
    private static final UUID PORTFOLIO = UUID.randomUUID();

    private static Order order(OrderSide side, String quantity) {
        OrderTicket ticket =
                new OrderTicket("KO", side, OrderType.MARKET, new BigDecimal(quantity), null, null, TimeInForce.DAY);
        return Order.place(
                UUID.randomUUID(),
                PORTFOLIO,
                UUID.randomUUID(),
                UUID.randomUUID(),
                ticket,
                OrderSource.MANUAL,
                NOW,
                NOW);
    }

    private static Execution fill(Order order, String quantity, String price, String commission) {
        BigDecimal size = new BigDecimal(quantity);
        BigDecimal at = new BigDecimal(price);
        SimulatedFill fill = new SimulatedFill(
                size, at, size.multiply(at), new BigDecimal(commission), BigDecimal.ZERO, BigDecimal.ZERO);
        SimulationOutcome outcome = new SimulationOutcome(Optional.of(fill), Optional.empty(), false, "1.0.0", 1, NOW);
        LatestPrice latest = new LatestPrice("KO", at, at, "SIMULATED", NOW);
        return Execution.of(UUID.randomUUID(), order, "USD", fill, latest, outcome, NOW);
    }

    @Test
    void aSaleRealizesTheGapWithTheAverageEntryOfTheMoment() {
        // F-TRD-08 : 10 à 100 puis 10 à 120, prix moyen 110 ; vente de 5 à 130
        Order first = order(OrderSide.BUY, "10");
        Order second = order(OrderSide.BUY, "10");
        Order sale = order(OrderSide.SELL, "5");
        List<Execution> position = List.of(
                fill(first, "10", "100", "1"), fill(second, "10", "120", "1.2"), fill(sale, "5", "130", "0.65"));

        OrderResult result = OrderResult.of(sale.id(), OrderSide.SELL, position, Optional.empty());

        assertThat(result.kind()).isEqualTo(OrderResult.Kind.REALIZED);
        assertThat(result.entryPrice()).isEqualByComparingTo("110");
        assertThat(result.exitPrice())
                .hasValueSatisfying(price -> assertThat(price).isEqualByComparingTo("130"));
        // (130 − 110) × 5 = 100 ; moins 0,65 de frais : 99,35 ; 100 / 550 = 18,18 %
        assertThat(result.grossAmount())
                .hasValueSatisfying(gross -> assertThat(gross).isEqualByComparingTo("100"));
        assertThat(result.netAmount()).hasValueSatisfying(net -> assertThat(net).isEqualByComparingTo("99.35"));
        assertThat(result.ratio().orElseThrow().doubleValue())
                .isCloseTo(0.181818, org.assertj.core.data.Offset.offset(1e-6));
    }

    @Test
    void aBuyIsMeasuredAtTheLastPrice() {
        Order buy = order(OrderSide.BUY, "10");
        List<Execution> position = List.of(fill(buy, "10", "100", "1"));

        OrderResult result = OrderResult.of(buy.id(), OrderSide.BUY, position, Optional.of(new BigDecimal("104")));

        assertThat(result.kind()).isEqualTo(OrderResult.Kind.LATENT);
        assertThat(result.grossAmount())
                .hasValueSatisfying(gross -> assertThat(gross).isEqualByComparingTo("40"));
        assertThat(result.netAmount()).hasValueSatisfying(net -> assertThat(net).isEqualByComparingTo("39"));
    }

    @Test
    void aPositionClosedThenReopenedStartsAgainFromItsNewEntry() {
        Order buy = order(OrderSide.BUY, "10");
        Order closing = order(OrderSide.SELL, "10");
        Order again = order(OrderSide.BUY, "4");
        Order sale = order(OrderSide.SELL, "4");
        List<Execution> position = List.of(
                fill(buy, "10", "100", "0"),
                fill(closing, "10", "90", "0"),
                fill(again, "4", "80", "0"),
                fill(sale, "4", "85", "0"));

        OrderResult result = OrderResult.of(sale.id(), OrderSide.SELL, position, Optional.empty());

        assertThat(result.entryPrice()).isEqualByComparingTo("80");
        assertThat(result.grossAmount())
                .hasValueSatisfying(gross -> assertThat(gross).isEqualByComparingTo("20"));
    }

    @Test
    void nothingFilledMeansNoResult() {
        Order waiting = order(OrderSide.BUY, "10");

        OrderResult result = OrderResult.of(waiting.id(), OrderSide.BUY, List.of(), Optional.of(BigDecimal.TEN));

        assertThat(result.kind()).isEqualTo(OrderResult.Kind.NONE);
        assertThat(result.grossAmount()).isEmpty();
    }
}
