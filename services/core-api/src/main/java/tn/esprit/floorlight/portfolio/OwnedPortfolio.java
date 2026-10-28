package tn.esprit.floorlight.portfolio;

import java.util.UUID;

/** Un portefeuille et son propriétaire. */
public record OwnedPortfolio(UUID portfolioId, UUID ownerId) {}
