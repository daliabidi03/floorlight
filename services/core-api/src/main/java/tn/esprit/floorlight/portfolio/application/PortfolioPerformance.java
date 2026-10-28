package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;

/**
 * Performance d'un portefeuille (UI-05) : courbe et rendements de market-engine, P&L réalisé et
 * latent tirés des positions, depuis l'ouverture ou la dernière réinitialisation.
 *
 * @param isUnrealizedComplete faux si un cours ou un taux manque : le P&L latent l'ignore
 */
public record PortfolioPerformance(
        ReferenceCurrency referenceCurrency,
        PerformanceCurve curve,
        BigDecimal realizedPnl,
        BigDecimal unrealizedPnl,
        boolean isUnrealizedComplete) {}
