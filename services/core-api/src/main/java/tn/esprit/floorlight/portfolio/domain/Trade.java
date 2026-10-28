package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Objects;

/**
 * Une exécution vue par le portefeuille, montants déjà convertis en devise de référence.
 *
 * @param signedQuantity quantité signée : positive à l'achat, négative à la vente (ADR-012 D1)
 * @param price prix d'exécution, dans la devise de cotation de l'instrument
 * @param settlement montant échangé (prix × quantité) converti, toujours positif
 * @param fee frais de courtage convertis, positifs ou nuls
 */
public record Trade(BigDecimal signedQuantity, BigDecimal price, BigDecimal settlement, BigDecimal fee, Instant at) {

    public Trade {
        Objects.requireNonNull(at, "at");
        if (signedQuantity.signum() == 0 || price.signum() <= 0 || settlement.signum() < 0 || fee.signum() < 0) {
            throw new IllegalArgumentException("exécution incohérente : " + signedQuantity + " à " + price);
        }
    }

    public boolean isBuy() {
        return signedQuantity.signum() > 0;
    }

    /** Liquidités de l'exécution : − (montant + frais) à l'achat, + (montant − frais) à la vente. */
    public BigDecimal cashFlow() {
        return isBuy() ? settlement.add(fee).negate() : settlement.subtract(fee);
    }
}
