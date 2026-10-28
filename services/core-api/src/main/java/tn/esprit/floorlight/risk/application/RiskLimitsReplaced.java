package tn.esprit.floorlight.risk.application;

import java.util.UUID;

/** Les limites d'un portefeuille viennent d'être remplacées : ses alertes sont revues après le commit. */
record RiskLimitsReplaced(UUID portfolioId, UUID ownerId) {}
