package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;

/**
 * Le compte d'une stratégie en direct, relu dans ses exécutions (F-EXT-08) : rien n'est gardé à
 * part, il ne peut donc pas s'écarter de ce qui a été exécuté. Dans la devise de l'instrument.
 *
 * @param quantity quantité que la stratégie détient
 * @param entryPrice prix moyen de la position qu'elle détient
 * @param cash capital alloué encore disponible
 * @param hasEntered elle a déjà acheté au moins une fois
 * @param executionCount nombre d'exécutions
 */
public record LiveLedger(
        BigDecimal quantity, Optional<BigDecimal> entryPrice, BigDecimal cash, boolean hasEntered, int executionCount) {

    private static final int PRICE_SCALE = 10;

    /** Une exécution vue par le compte : prix, montant et frais dans la devise de l'instrument. */
    public record Fill(boolean isBuy, BigDecimal quantity, BigDecimal price, BigDecimal notional, BigDecimal fee) {}

    public static LiveLedger of(BigDecimal allocatedCapital, List<Fill> fills) {
        BigDecimal quantity = BigDecimal.ZERO;
        BigDecimal entryPrice = null;
        BigDecimal cash = allocatedCapital;
        boolean hasEntered = false;
        for (Fill fill : fills) {
            if (fill.isBuy()) {
                entryPrice = averagePrice(entryPrice, quantity, fill);
                quantity = quantity.add(fill.quantity());
                cash = cash.subtract(fill.notional()).subtract(fill.fee());
                hasEntered = true;
            } else {
                quantity = quantity.subtract(fill.quantity());
                cash = cash.add(fill.notional()).subtract(fill.fee());
                entryPrice = quantity.signum() == 0 ? null : entryPrice;
            }
        }
        return new LiveLedger(quantity, Optional.ofNullable(entryPrice), cash, hasEntered, fills.size());
    }

    private static BigDecimal averagePrice(BigDecimal average, BigDecimal held, Fill fill) {
        if (average == null) {
            return fill.price();
        }
        return average.multiply(held)
                .add(fill.price().multiply(fill.quantity()))
                .divide(held.add(fill.quantity()), PRICE_SCALE, RoundingMode.HALF_EVEN);
    }

    /** Ce que vaut le compte à ce cours : le capital restant, plus la position. */
    public BigDecimal valueAt(BigDecimal price) {
        return cash.add(quantity.multiply(price));
    }
}
