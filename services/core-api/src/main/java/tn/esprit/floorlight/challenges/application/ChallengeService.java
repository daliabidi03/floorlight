package tn.esprit.floorlight.challenges.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.challenges.domain.Challenge;
import tn.esprit.floorlight.challenges.domain.ChallengeCompletions;
import tn.esprit.floorlight.challenges.domain.ChallengeEvaluator;
import tn.esprit.floorlight.challenges.domain.ChallengeProgress;

/**
 * Les défis d'un élève (FOR-06, ADR-026 D5-D6) : vérifiés sur l'historique de son compte à chaque
 * lecture ; une réussite constatée pour la première fois est gardée, et le badge reste acquis.
 */
@Service
public class ChallengeService {

    private final AccountHistoryReader histories;
    private final ChallengeCompletions completions;
    private final Clock clock;

    ChallengeService(AccountHistoryReader histories, ChallengeCompletions completions, Clock clock) {
        this.histories = histories;
        this.completions = completions;
        this.clock = clock;
    }

    @Transactional
    public List<ChallengeView> challengesOf(UUID userId) {
        Map<Challenge, Instant> kept = completions.findByUser(userId);
        Instant now = clock.instant();
        return ChallengeEvaluator.evaluate(histories.historyOf(userId)).stream()
                .map(progress -> viewOf(userId, progress, kept, now))
                .toList();
    }

    private ChallengeView viewOf(UUID userId, ChallengeProgress progress, Map<Challenge, Instant> kept, Instant now) {
        Challenge challenge = progress.challenge();
        Instant keptAt = kept.get(challenge);
        if (keptAt != null) {
            return new ChallengeView(challenge, challenge.target(), keptAt);
        }
        progress.achievement().ifPresent(achievedAt -> completions.record(userId, challenge, achievedAt, now));
        return new ChallengeView(challenge, progress.progress(), progress.achievedAt());
    }
}
