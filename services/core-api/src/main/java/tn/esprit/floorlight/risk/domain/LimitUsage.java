package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;

/**
 * Une limite et la part qu'elle encadre, avant et après l'ordre envisagé.
 *
 * @param subject instrument, classe d'actifs ou devise mesurés ; vide pour la VaR du portefeuille
 */
public record LimitUsage(LimitRule rule, Optional<String> subject, BigDecimal before, BigDecimal after) {

    private static final int UTILIZATION_SCALE = 4;

    /** Part de la limite utilisée après l'ordre : 1 = limite atteinte. */
    public BigDecimal utilizationAfter() {
        return after.divide(rule.threshold(), UTILIZATION_SCALE, RoundingMode.HALF_EVEN);
    }

    public boolean isExceededAfter() {
        return after.compareTo(rule.threshold()) > 0;
    }

    /**
     * Bloque l'ordre : limite bloquante, dépassée après, et aggravée par l'ordre. Une vente qui
     * réduit une position déjà trop lourde n'est jamais bloquée.
     */
    public boolean isBlocking() {
        return rule.severity() == LimitSeverity.BLOCK && isExceededAfter() && after.compareTo(before) > 0;
    }
}
