package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Composition valorisée d'un portefeuille, dans sa devise de référence.
 *
 * @param referenceCurrency devise du portefeuille (ISO 4217)
 * @param isValuationComplete faux si un cours ou un taux manque : la position compte alors pour sa
 *     base de coût
 */
public record HoldingsSnapshot(
        UUID portfolioId,
        String referenceCurrency,
        BigDecimal cash,
        List<Holding> holdings,
        boolean isValuationComplete) {

    public HoldingsSnapshot {
        holdings = List.copyOf(holdings);
    }

    /** Liquidités plus la valeur de chaque position. */
    public BigDecimal totalValue() {
        return holdings.stream().map(Holding::value).reduce(cash, BigDecimal::add);
    }

    /**
     * Une position ouverte.
     *
     * @param value quantité × dernier cours × taux du moment, dans la devise du portefeuille
     */
    public record Holding(String symbol, String assetClass, BigDecimal quantity, BigDecimal value) {}
}
