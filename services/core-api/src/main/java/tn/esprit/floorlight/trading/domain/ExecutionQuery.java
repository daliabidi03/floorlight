package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;

/**
 * Ce qui est demandé au modèle d'exécution : l'ordre, ou ce qu'il en reste, et le dernier prix connu.
 *
 * @param price dernier prix reçu de market-engine, dans la devise de cotation
 */
public record ExecutionQuery(
        String symbol,
        OrderSide side,
        OrderType type,
        BigDecimal quantity,
        BigDecimal limitPrice,
        BigDecimal stopPrice,
        boolean isStopTriggered,
        BigDecimal price) {

    public static ExecutionQuery of(
            OrderTicket ticket, BigDecimal remaining, boolean isStopTriggered, BigDecimal price) {
        return new ExecutionQuery(
                ticket.symbol(),
                ticket.side(),
                ticket.type(),
                remaining,
                ticket.limitPrice(),
                ticket.stopPrice(),
                isStopTriggered,
                price);
    }
}
