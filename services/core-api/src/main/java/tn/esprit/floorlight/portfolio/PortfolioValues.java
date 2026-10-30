package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour l'administration (ADM-09) : chaque portefeuille à sa valeur
 * du moment, comme son propriétaire la voit (F-TRD-02).
 */
public interface PortfolioValues {

    /** Tous les portefeuilles de la plateforme, valorisés au dernier cours et au taux du moment. */
    List<PortfolioValue> all();

    /**
     * Montants dans la devise de référence du portefeuille.
     *
     * @param profitSinceStart valeur totale − capital initial (depuis l'ouverture ou la dernière
     *     réinitialisation)
     * @param isValuationComplete faux si un cours ou un taux manque : la valeur est alors estimée
     */
    record PortfolioValue(
            UUID portfolioId,
            UUID ownerId,
            String name,
            String referenceCurrency,
            BigDecimal initialCapital,
            BigDecimal totalValue,
            BigDecimal profitSinceStart,
            boolean isValuationComplete,
            int openPositionCount) {}
}
