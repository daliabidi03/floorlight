package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Les ordres qui amènent des lignes à leurs parts visées (IA-PRD-02, docs/formules.md F-TRD-13).
 * Chaque quantité est arrondie vers le bas à la quotité ; les ventes passent d'abord, pour libérer
 * de quoi acheter.
 */
public final class RebalancePlanner {

    private RebalancePlanner() {}

    /**
     * Une ligne ouverte et sa part visée du capital investi.
     *
     * @param value valeur du moment, dans la devise du portefeuille
     * @param lotSize quotité de l'instrument
     */
    public record Line(
            String symbol, BigDecimal quantity, BigDecimal value, BigDecimal targetWeight, BigDecimal lotSize) {}

    public record PlannedOrder(String symbol, OrderSide side, BigDecimal quantity) {}

    public static List<PlannedOrder> plan(List<Line> lines) {
        BigDecimal invested = lines.stream().map(Line::value).reduce(BigDecimal.ZERO, BigDecimal::add);
        List<PlannedOrder> orders = new ArrayList<>();
        for (Line line : lines) {
            BigDecimal target = line.targetWeight().multiply(invested);
            BigDecimal gap = target.subtract(line.value());
            OrderSide side = gap.signum() < 0 ? OrderSide.SELL : OrderSide.BUY;
            BigDecimal unitValue = line.value().divide(line.quantity(), MathContext.DECIMAL64);
            BigDecimal wanted = gap.abs().divide(unitValue, MathContext.DECIMAL64);
            BigDecimal allowed = side == OrderSide.SELL ? wanted.min(line.quantity()) : wanted;
            BigDecimal lots = allowed.divide(line.lotSize(), 0, RoundingMode.FLOOR);
            if (lots.signum() > 0) {
                orders.add(new PlannedOrder(line.symbol(), side, lots.multiply(line.lotSize())));
            }
        }
        orders.sort(Comparator.comparing(PlannedOrder::side, Comparator.comparing(side -> side != OrderSide.SELL)));
        return List.copyOf(orders);
    }
}
