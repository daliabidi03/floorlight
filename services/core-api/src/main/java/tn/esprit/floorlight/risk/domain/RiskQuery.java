package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.List;

/**
 * Composition d'un portefeuille à évaluer : liquidités et positions, dans la devise du portefeuille.
 *
 * @param referenceCurrency devise du portefeuille (ISO 4217)
 */
public record RiskQuery(String referenceCurrency, BigDecimal cash, List<RiskHolding> holdings) {

    public RiskQuery {
        holdings = List.copyOf(holdings);
    }

    /** Une position, à sa valeur du moment. */
    public record RiskHolding(String symbol, BigDecimal quantity, BigDecimal value) {}
}
