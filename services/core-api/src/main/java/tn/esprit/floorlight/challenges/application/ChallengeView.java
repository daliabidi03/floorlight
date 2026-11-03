package tn.esprit.floorlight.challenges.application;

import java.time.Instant;
import java.util.Optional;
import tn.esprit.floorlight.challenges.domain.Challenge;

/**
 * Un défi pour l'élève : sa progression et, une fois réussi, la date de sa réussite (gardée même si
 * l'historique change ensuite).
 */
public record ChallengeView(Challenge challenge, int progress, Instant achievedAt) {

    public Optional<Instant> achievement() {
        return Optional.ofNullable(achievedAt);
    }
}
