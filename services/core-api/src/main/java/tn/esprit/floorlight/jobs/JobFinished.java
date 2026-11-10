package tn.esprit.floorlight.jobs;

import java.util.UUID;

/**
 * Un calcul long est terminé, réussi ou échoué (EXT-53) : relayé depuis Redis {@code jobs.events}
 * (ADR-002 D8) et publié dans une transaction, pour les notifications (ADR-052 D2).
 *
 * @param kind le genre de calcul ({@code backtest}, {@code stress_test}, {@code trend_training}…)
 * @param isSucceeded vrai si le calcul a réussi
 * @param message le dernier message du calcul, en français
 */
public record JobFinished(UUID ownerId, UUID jobId, String kind, boolean isSucceeded, String message) {}
