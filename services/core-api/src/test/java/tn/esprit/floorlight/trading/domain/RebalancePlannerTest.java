package tn.esprit.floorlight.trading.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.trading.domain.RebalancePlanner.Line;
import tn.esprit.floorlight.trading.domain.RebalancePlanner.PlannedOrder;

/** Quantités d'un rééquilibrage (F-TRD-13) : calculs à la main, ventes d'abord, quotité respectée. */
class RebalancePlannerTest {

    private static Line line(String symbol, String quantity, String value, String weight, String lot) {
        return new Line(
                symbol, new BigDecimal(quantity), new BigDecimal(value), new BigDecimal(weight), new BigDecimal(lot));
    }

    @Test
    void sellsComeFirstAndQuantitiesFollowTheLatestUnitValue() {
        // 10 000 investis. A vaut 70 l'unité : 7 000 → 5 000, soit 28,57 unités, arrondies à 28.
        // B vaut 100 l'unité : 3 000 → 5 000, soit 20 unités.
        List<PlannedOrder> orders = RebalancePlanner.plan(
                List.of(line("B", "30", "3000", "0.5", "1"), line("A", "100", "7000", "0.5", "1")));

        assertThat(orders).hasSize(2);
        assertThat(orders.get(0).symbol()).isEqualTo("A");
        assertThat(orders.get(0).side()).isEqualTo(OrderSide.SELL);
        assertThat(orders.get(0).quantity()).isEqualByComparingTo("28");
        assertThat(orders.get(1).symbol()).isEqualTo("B");
        assertThat(orders.get(1).side()).isEqualTo(OrderSide.BUY);
        assertThat(orders.get(1).quantity()).isEqualByComparingTo("20");
    }

    @Test
    void quantitiesRoundDownToTheLot() {
        // 500 d'écart. A vaut 10 l'unité : 50 unités, soit 40 avec une quotité de 20.
        // B vaut 20 l'unité : 25 unités, soit 20.
        List<PlannedOrder> orders = RebalancePlanner.plan(
                List.of(line("A", "100", "1000", "0.75", "20"), line("B", "50", "1000", "0.25", "20")));

        assertThat(orders.get(0).symbol()).isEqualTo("B");
        assertThat(orders.get(0).quantity()).isEqualByComparingTo("20");
        assertThat(orders.get(1).symbol()).isEqualTo("A");
        assertThat(orders.get(1).quantity()).isEqualByComparingTo("40");
    }

    @Test
    void aSmallGapBelowOneLotPlacesNoOrder() {
        List<PlannedOrder> orders = RebalancePlanner.plan(
                List.of(line("A", "10", "1000", "0.5001", "1"), line("B", "10", "1000", "0.4999", "1")));

        assertThat(orders).isEmpty();
    }

    @Test
    void aSaleNeverExceedsTheHeldQuantity() {
        List<PlannedOrder> orders = RebalancePlanner.plan(
                List.of(line("A", "10", "1000", "0", "0.01"), line("B", "10", "1000", "1", "0.01")));

        assertThat(orders.get(0).side()).isEqualTo(OrderSide.SELL);
        assertThat(orders.get(0).quantity()).isEqualByComparingTo("10");
    }
}
