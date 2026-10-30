package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Optional;
import java.util.UUID;

/**
 * Un portefeuille d'un client, dans sa devise de référence, valorisé au cours du moment (ADM-09).
 *
 * @param profitSinceStart valeur totale − capital initial
 */
public record ClientPortfolio(
        UUID id,
        String name,
        String currency,
        BigDecimal initialCapital,
        BigDecimal totalValue,
        BigDecimal profitSinceStart,
        boolean isValuationComplete,
        int openPositionCount) {

    /** Décimales d'un rendement (0,0143 = 1,43 %). */
    public static final int RATIO_SCALE = 4;

    /** Rendement depuis l'ouverture (F-ADM-01) : gain / capital initial ; vide sans capital. */
    public Optional<BigDecimal> returnRatio() {
        if (initialCapital.signum() == 0) {
            return Optional.empty();
        }
        return Optional.of(profitSinceStart.divide(initialCapital, RATIO_SCALE, RoundingMode.HALF_EVEN));
    }
}
