package tn.esprit.floorlight.notifications.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Une alerte de prix : elle se déclenche une fois, au premier cours qui franchit le seuil, puis
 * s'éteint (ADR-052 D4). {@code triggeredAt} et {@code triggerPrice} sont nuls tant qu'elle attend.
 */
public record PriceAlert(
        UUID id,
        UUID userId,
        String symbol,
        PriceAlertDirection direction,
        BigDecimal threshold,
        Instant createdAt,
        Instant triggeredAt,
        BigDecimal triggerPrice) {

    /** Au plus 20 alertes qui attendent, par compte. */
    public static final int MAX_ACTIVE_PER_USER = 20;

    public boolean isActive() {
        return triggeredAt == null;
    }

    public boolean isReachedBy(BigDecimal price) {
        return isActive() && direction.isReachedBy(price, threshold);
    }
}
