package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

/**
 * Ce que le trading doit savoir d'un portefeuille pour accepter un ordre.
 *
 * @param referenceCurrency devise des liquidités (ISO 4217)
 * @param openQuantities quantité détenue par instrument (positions ouvertes)
 */
public record TradingAccount(
        UUID portfolioId, String referenceCurrency, BigDecimal cash, Map<String, BigDecimal> openQuantities) {

    public TradingAccount {
        openQuantities = Map.copyOf(openQuantities);
    }

    public BigDecimal heldQuantity(String symbol) {
        return openQuantities.getOrDefault(symbol, BigDecimal.ZERO);
    }
}
