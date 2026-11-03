package tn.esprit.floorlight.challenges.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Une inscription : l'élève, son portefeuille dédié, et son classement final une fois le concours
 * terminé.
 */
public record CompetitionEntry(
        UUID competitionId, UUID userId, UUID portfolioId, Instant joinedAt, FinalStanding finalStanding) {

    /** Classement figé à la fin du concours, avec la valeur finale du portefeuille. */
    public record FinalStanding(int rank, Standing standing, BigDecimal finalValue) {}

    public Optional<FinalStanding> finalResult() {
        return Optional.ofNullable(finalStanding);
    }
}
