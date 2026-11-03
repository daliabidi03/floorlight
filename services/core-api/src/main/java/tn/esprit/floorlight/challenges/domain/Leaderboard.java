package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

/**
 * Le classement d'un concours (ADR-026 D2) : par score ajusté au risque, puis par rendement, puis
 * par inscription la plus ancienne. Rangs 1, 2, 3… sans ex æquo.
 */
public final class Leaderboard {

    /** Un participant à classer. */
    public record Participant(UUID userId, Instant joinedAt, Standing standing) {}

    /** Un participant classé. */
    public record Ranked(int rank, Participant participant) {}

    private static final Comparator<Participant> ORDER = Comparator.comparingDouble(
                    (Participant participant) -> participant.standing().score())
            .reversed()
            .thenComparing(Comparator.comparingDouble(
                            (Participant participant) -> participant.standing().totalReturn())
                    .reversed())
            .thenComparing(Participant::joinedAt);

    private Leaderboard() {}

    public static List<Ranked> rank(List<Participant> participants) {
        List<Participant> ordered = new ArrayList<>(participants);
        ordered.sort(ORDER);
        List<Ranked> ranked = new ArrayList<>();
        for (int index = 0; index < ordered.size(); index++) {
            ranked.add(new Ranked(index + 1, ordered.get(index)));
        }
        return List.copyOf(ranked);
    }
}
