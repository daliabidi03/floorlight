package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Un instrument que les clients de démonstration peuvent négocier : historique réel complet. */
public record DemoInstrument(
        String symbol, String assetClass, String currency, BigDecimal tickSize, BigDecimal lotSize) {

    /** Le prix arrondi au pas de cotation le plus proche, jamais nul. */
    public BigDecimal onTick(BigDecimal price) {
        BigDecimal ticks = price.divide(tickSize, 0, RoundingMode.HALF_EVEN).max(BigDecimal.ONE);
        return ticks.multiply(tickSize).stripTrailingZeros();
    }

    /** La quantité ramenée au nombre entier de lots inférieur (0 si moins d'un lot). */
    public BigDecimal wholeLots(BigDecimal quantity) {
        return quantity.divide(lotSize, 0, RoundingMode.DOWN).multiply(lotSize).stripTrailingZeros();
    }

    /** La plus grande quantité, en lots entiers, que permet ce budget au prix donné (0 si aucune). */
    public BigDecimal affordableQuantity(BigDecimal budget, BigDecimal price) {
        if (budget.signum() <= 0 || price.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        BigDecimal lots = budget.divide(price.multiply(lotSize), 0, RoundingMode.DOWN);
        return lots.multiply(lotSize).stripTrailingZeros();
    }
}
