package tn.esprit.floorlight.risk.application;

import java.time.Instant;
import tn.esprit.floorlight.risk.domain.CurrentRiskLight;

/** Le feu de risque du portefeuille tel qu'il est, avec sa devise et l'instant de la mesure. */
public record PortfolioRiskLight(String referenceCurrency, CurrentRiskLight light, Instant measuredAt) {}
