package tn.esprit.floorlight.trading.domain;

import java.util.UUID;

/** Le nombre d'ordres exécutés d'un portefeuille. */
public record PortfolioOrderCount(UUID portfolioId, long orders) {}
