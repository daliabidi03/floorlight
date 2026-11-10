package tn.esprit.floorlight.challenges;

import java.util.List;
import java.util.UUID;

/**
 * Le classement final d'un concours est figé (EXT-53) : chaque inscrit apprend son rang. Publié dans
 * la transaction du classement (ADR-026 D2, ADR-052 D2).
 */
public record CompetitionFinished(UUID competitionId, String title, List<Result> results) {

    public CompetitionFinished {
        results = List.copyOf(results);
    }

    /** Le rang d'un inscrit, sur {@code participants}. */
    public record Result(UUID userId, int rank, int participants) {}
}
