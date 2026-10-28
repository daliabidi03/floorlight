package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.util.Objects;

/**
 * Ce que l'utilisateur demande (TRD-01) : instrument, sens, type, quantité, cours et validité.
 *
 * @param limitPrice cours limite, pour un ordre limite ou stop-limite ; {@code null} sinon
 * @param stopPrice seuil de déclenchement, pour un ordre stop ou stop-limite ; {@code null} sinon
 */
public record OrderTicket(
        String symbol,
        OrderSide side,
        OrderType type,
        BigDecimal quantity,
        BigDecimal limitPrice,
        BigDecimal stopPrice,
        TimeInForce timeInForce) {

    public OrderTicket {
        Objects.requireNonNull(symbol, "symbol");
        Objects.requireNonNull(side, "side");
        Objects.requireNonNull(type, "type");
        Objects.requireNonNull(quantity, "quantity");
        Objects.requireNonNull(timeInForce, "timeInForce");
    }

    public boolean hasLimit() {
        return type == OrderType.LIMIT || type == OrderType.STOP_LIMIT;
    }

    public boolean hasStop() {
        return type == OrderType.STOP || type == OrderType.STOP_LIMIT;
    }
}
