package tn.esprit.floorlight.jobs.domain;

import java.util.Objects;
import java.util.UUID;

/**
 * L'avancement d'un job d'un service Python, tel que publié sur Redis {@code jobs.events} (ADR-002 D8). Il ne
 * porte ni paramètres ni résultats : l'interface relit le job et son résultat par l'API, avec ses droits.
 *
 * @param service le service qui calcule ({@code market-engine}…) : l'interface y relit le job
 * @param resultId le résultat enregistré (ex. le backtest), une fois le job réussi ; sinon null
 */
public record JobEvent(
        String service,
        UUID jobId,
        UUID ownerId,
        String kind,
        String status,
        int progress,
        String message,
        UUID resultId) {

    private static final int MAX_PROGRESS = 100;

    public JobEvent {
        Objects.requireNonNull(service, "service");
        Objects.requireNonNull(jobId, "jobId");
        Objects.requireNonNull(ownerId, "ownerId");
        Objects.requireNonNull(kind, "kind");
        Objects.requireNonNull(status, "status");
        Objects.requireNonNull(message, "message");
        if (progress < 0 || progress > MAX_PROGRESS) {
            throw new IllegalArgumentException("avancement entre 0 et 100 : " + progress);
        }
    }
}
