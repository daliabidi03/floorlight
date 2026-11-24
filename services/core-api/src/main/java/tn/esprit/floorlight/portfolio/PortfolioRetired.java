package tn.esprit.floorlight.portfolio;

import java.time.Instant;
import java.util.UUID;

/**
 * Un portefeuille d'exemple vient d'être retiré (ADR-107 D4). Publié dans la transaction du retrait :
 * le trading y annule ses ordres actifs et ses protections, et arrête ses stratégies en direct.
 */
public record PortfolioRetired(UUID portfolioId, UUID ownerId, Instant at) {}
