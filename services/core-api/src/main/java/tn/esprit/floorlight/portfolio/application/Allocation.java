package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.util.List;

/**
 * Répartition d'un portefeuille (UI-03, docs/formules.md F-TRD-10), triée de la plus grande part à
 * la plus petite.
 *
 * @param byAssetClass actions, obligations, matières premières, devises, et liquidités ({@code CASH})
 * @param byCurrency devises d'exposition (devise de cotation ; devise de base pour une paire) ; les
 *     liquidités comptent dans la devise du portefeuille
 * @param isValuationComplete faux si un cours ou un taux manque : la position compte alors pour sa base de coût
 */
public record Allocation(
        BigDecimal totalValue,
        List<AllocationSlice> byAssetClass,
        List<AllocationSlice> byCurrency,
        boolean isValuationComplete) {}
