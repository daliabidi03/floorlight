package tn.esprit.floorlight.market.domain;

import java.time.Instant;
import java.time.LocalDate;

/**
 * Horloge du mode Rejeu historique publiée par market-engine (ADR-007 D11) : l'instant du passé
 * rejoué au dernier battement de cœur, et la vitesse à laquelle il avance.
 */
public record ReplayProgress(Instant simulatedAt, int speed, LocalDate startDate, boolean isFinished) {}
