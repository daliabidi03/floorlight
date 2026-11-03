package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.Optional;

/**
 * Où en est un défi : combien d'événements comptés, au plus sa cible, et quand il a été réussi.
 *
 * @param achievedAt date de l'événement qui a rempli la cible (le 10e ordre exécuté…), ou null
 */
public record ChallengeProgress(Challenge challenge, int progress, Instant achievedAt) {

    public Optional<Instant> achievement() {
        return Optional.ofNullable(achievedAt);
    }

    public boolean isCompleted() {
        return achievedAt != null;
    }
}
