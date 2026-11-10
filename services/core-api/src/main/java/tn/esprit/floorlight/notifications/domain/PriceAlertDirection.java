package tn.esprit.floorlight.notifications.domain;

import java.math.BigDecimal;

/** Le sens d'une alerte de prix (ADR-052 D4). */
public enum PriceAlertDirection {
    ABOVE,
    BELOW;

    /** Vrai si ce cours franchit le seuil (au-dessus ou au-dessous, seuil compris). */
    public boolean isReachedBy(BigDecimal price, BigDecimal threshold) {
        int comparison = price.compareTo(threshold);
        return this == ABOVE ? comparison >= 0 : comparison <= 0;
    }
}
