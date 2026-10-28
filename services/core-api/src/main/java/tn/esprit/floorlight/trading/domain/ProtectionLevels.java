package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.util.Optional;
import tn.esprit.floorlight.shared.NumberText;

/**
 * Seuils d'une protection (RSK-03), pour une position acheteuse (la vente à découvert est fermée,
 * ADR-012 D1).
 *
 * @param stopLossPrice vendre si le cours descend à ce prix ou plus bas
 * @param takeProfitPrice vendre si le cours monte à ce prix ou plus haut
 * @param trailingPercent stop suiveur : vendre si le cours recule de cette part depuis son plus haut
 *     (0.05 = 5 %)
 */
public record ProtectionLevels(BigDecimal stopLossPrice, BigDecimal takeProfitPrice, BigDecimal trailingPercent) {

    /** Bornes du stop suiveur : de 0,1 % à 50 % sous le plus haut. */
    public static final BigDecimal MIN_TRAILING = new BigDecimal("0.001");

    public static final BigDecimal MAX_TRAILING = new BigDecimal("0.5");

    public boolean isEmpty() {
        return stopLossPrice == null && takeProfitPrice == null && trailingPercent == null;
    }

    /**
     * Seuils cohérents avec le dernier cours : stop sous le cours, objectif au-dessus, stop suiveur
     * dans ses bornes.
     */
    public Optional<OrderProblem> check(BigDecimal lastPrice) {
        if (isEmpty()) {
            return Optional.of(new OrderProblem(
                    "PROTECTION_EMPTY", "Indiquez au moins un stop-loss, un take-profit ou un stop suiveur."));
        }
        if (stopLossPrice != null && (stopLossPrice.signum() <= 0 || stopLossPrice.compareTo(lastPrice) >= 0)) {
            return Optional.of(new OrderProblem(
                    "STOP_LOSS_ABOVE_PRICE",
                    "Le stop-loss doit être positif et sous le dernier cours (" + NumberText.of(lastPrice) + ")."));
        }
        if (takeProfitPrice != null && takeProfitPrice.compareTo(lastPrice) <= 0) {
            return Optional.of(new OrderProblem(
                    "TAKE_PROFIT_BELOW_PRICE",
                    "Le take-profit doit être au-dessus du dernier cours (" + NumberText.of(lastPrice) + ")."));
        }
        if (trailingPercent != null
                && (trailingPercent.compareTo(MIN_TRAILING) < 0 || trailingPercent.compareTo(MAX_TRAILING) > 0)) {
            return Optional.of(
                    new OrderProblem("TRAILING_OUT_OF_RANGE", "Le stop suiveur va de 0,1 % à 50 % sous le plus haut."));
        }
        return Optional.empty();
    }
}
