package tn.esprit.floorlight.admin.domain;

import java.math.BigDecimal;

/**
 * Les clients retenus en quelques nombres (ADM-09).
 *
 * @param medianReturn rendement médian des clients qui en ont un ; nul s'il n'y en a aucun
 */
public record ClientPerformanceOverview(
        long clients, long withPortfolio, long inProfit, long inLoss, BigDecimal medianReturn) {}
