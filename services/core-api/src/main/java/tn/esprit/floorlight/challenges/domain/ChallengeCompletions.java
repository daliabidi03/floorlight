package tn.esprit.floorlight.challenges.domain;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** Les défis réussis, gardés à leur première réussite constatée (port ; ADR-026 D5). */
public interface ChallengeCompletions {

    /** Les défis réussis d'un élève, avec la date de leur réussite ; les codes retirés du catalogue sont ignorés. */
    Map<Challenge, Instant> findByUser(UUID userId);

    /** Garde une réussite ; une réussite déjà gardée ne change pas. */
    void record(UUID userId, Challenge challenge, Instant achievedAt, Instant recordedAt);
}
