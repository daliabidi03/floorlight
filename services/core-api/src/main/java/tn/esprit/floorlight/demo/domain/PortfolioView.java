package tn.esprit.floorlight.demo.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Ce qu'un client voit de son portefeuille avant de décider : liquidités et valeur totale dans la
 * devise du portefeuille, positions ouvertes.
 */
public record PortfolioView(UUID id, String currency, BigDecimal cash, BigDecimal totalValue, List<Holding> holdings) {

    /** Une position ouverte : l'instrument et la quantité détenue. */
    public record Holding(String symbol, BigDecimal quantity) {}

    public PortfolioView {
        holdings = List.copyOf(holdings);
    }
}
