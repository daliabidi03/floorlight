package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.util.Optional;

/**
 * Règles d'un ordre bien formé (TRD-01) : quantité en lots entiers, cours au pas de cotation, cours
 * présents selon le type.
 */
public final class OrderRules {

    private OrderRules() {}

    public static Optional<OrderProblem> check(OrderTicket ticket, BigDecimal tickSize, BigDecimal lotSize) {
        if (ticket.quantity().signum() <= 0 || !isMultipleOf(ticket.quantity(), lotSize)) {
            return Optional.of(new OrderProblem(
                    "QUANTITY_NOT_A_LOT_MULTIPLE",
                    "La quantité doit être un multiple positif de la quotité ("
                            + lotSize.stripTrailingZeros().toPlainString() + ")."));
        }
        if (ticket.hasLimit() && !isValidPrice(ticket.limitPrice(), tickSize)) {
            return Optional.of(new OrderProblem("LIMIT_PRICE_INVALID", priceRule("cours limite", tickSize)));
        }
        if (ticket.hasStop() && !isValidPrice(ticket.stopPrice(), tickSize)) {
            return Optional.of(new OrderProblem("STOP_PRICE_INVALID", priceRule("seuil de déclenchement", tickSize)));
        }
        return Optional.empty();
    }

    static boolean isMultipleOf(BigDecimal value, BigDecimal step) {
        return value.remainder(step).signum() == 0;
    }

    private static boolean isValidPrice(BigDecimal price, BigDecimal tickSize) {
        return price != null && price.signum() > 0 && isMultipleOf(price, tickSize);
    }

    private static String priceRule(String label, BigDecimal tickSize) {
        return "Indiquez un " + label + " positif, multiple du pas de cotation ("
                + tickSize.stripTrailingZeros().toPlainString() + ").";
    }
}
