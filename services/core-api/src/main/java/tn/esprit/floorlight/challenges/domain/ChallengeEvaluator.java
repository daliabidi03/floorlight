package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

/**
 * Vérifie les défis sur l'historique d'un compte (ADR-026 D5) : la progression est le nombre
 * d'événements comptés, au plus la cible ; le défi est réussi à la date de l'événement qui atteint
 * la cible, les événements pris dans l'ordre du temps.
 */
public final class ChallengeEvaluator {

    private ChallengeEvaluator() {}

    public static List<ChallengeProgress> evaluate(AccountHistory history) {
        return Arrays.stream(Challenge.values())
                .map(challenge -> progressOf(challenge, history.eventsOf(challenge.measure())))
                .toList();
    }

    private static ChallengeProgress progressOf(Challenge challenge, List<Instant> events) {
        List<Instant> inOrder = events.stream().sorted().toList();
        int target = challenge.target();
        Instant achievedAt = inOrder.size() >= target ? inOrder.get(target - 1) : null;
        return new ChallengeProgress(challenge, Math.min(inOrder.size(), target), achievedAt);
    }
}
