package tn.esprit.floorlight.portfolio;

import java.time.Instant;
import java.util.UUID;

/**
 * Un portefeuille vient d'être réinitialisé (ADR-012 D7). Publié dans la transaction de la
 * réinitialisation : le trading y annule les ordres actifs du portefeuille, dans la même transaction.
 */
public record PortfolioReset(UUID portfolioId, UUID ownerId, Instant at) {}
