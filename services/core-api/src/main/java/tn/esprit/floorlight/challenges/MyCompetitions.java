package tn.esprit.floorlight.challenges;

import java.time.Instant;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.Set;
import java.util.UUID;

/**
 * Le concours qui compte pour un apprenant (Command Center, EXT-243, B.5) : celui où il est inscrit
 * et qui tourne, sinon celui où il est inscrit et qui va commencer ; la même règle que le tableau
 * de bord d'avant. Son rang et ses mesures viennent du classement du concours.
 */
public interface MyCompetitions {

    Optional<CompetitionStanding> currentOf(UUID userId, Set<String> roles);

    /**
     * @param status {@code RUNNING} ou {@code UPCOMING}
     * @param rank vide avant le départ, ou tant que le classement ne le compte pas
     * @param totalReturn rendement depuis le départ (F-ARN-01) ; vide avant le départ
     * @param maxDrawdown plus forte baisse, positive (0,04 = -4 %)
     */
    record CompetitionStanding(
            UUID competitionId,
            String title,
            String status,
            Instant startsAt,
            Instant endsAt,
            OptionalInt rank,
            int participantCount,
            Optional<Double> totalReturn,
            Optional<Double> maxDrawdown,
            Optional<Double> score) {}
}
