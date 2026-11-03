package tn.esprit.floorlight.learning.application;

import java.text.Collator;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.identity.ClientAccounts;
import tn.esprit.floorlight.identity.ClientAccounts.ClientAccount;
import tn.esprit.floorlight.learning.domain.LearnerSummaries;
import tn.esprit.floorlight.learning.domain.LearnerSummaries.LearnerSummary;
import tn.esprit.floorlight.learning.domain.LearningProgress;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Le suivi des apprenants par le formateur (ADR-027 D5, permission {@code learner_progress:read}) :
 * chaque client sous son pseudonyme, jamais son adresse, avec le résumé de son apprentissage ; puis
 * sa progression, la même que celle qu'il voit (FOR-07).
 */
@Service
public class LearnerFollowUpQueries {

    private final ClientAccounts clients;
    private final LearnerSummaries summaries;
    private final LearningProgressQueries progress;

    LearnerFollowUpQueries(ClientAccounts clients, LearnerSummaries summaries, LearningProgressQueries progress) {
        this.clients = clients;
        this.summaries = summaries;
        this.progress = progress;
    }

    public record Learner(UUID id, String displayName, boolean isDemo, LearnerSummary summary) {}

    /** Les plus récemment actifs d'abord, puis ceux qui n'ont rien fait, par pseudonyme. */
    @Transactional(readOnly = true)
    public List<Learner> learners() {
        Map<UUID, LearnerSummary> byLearner = summaries.all();
        Collator french = Collator.getInstance(Locale.FRENCH);
        return clients.all().stream()
                .filter(client -> !"DELETED".equals(client.status()))
                .map(client -> new Learner(
                        client.id(),
                        client.displayName(),
                        client.isDemo(),
                        byLearner.getOrDefault(client.id(), LearnerSummary.NONE)))
                .sorted(Comparator.comparing(
                                (Learner learner) -> learner.summary().lastActivityAt(),
                                Comparator.nullsLast(Comparator.<Instant>reverseOrder()))
                        .thenComparing(Learner::displayName, french))
                .toList();
    }

    /** La progression d'un client ; un compte qui n'est pas un client n'est pas suivi (404). */
    @Transactional(readOnly = true)
    public LearningProgress progressOf(UUID learnerId) {
        boolean isClient = clients.all().stream().map(ClientAccount::id).anyMatch(learnerId::equals);
        if (!isClient) {
            throw new BusinessException(Kind.NOT_FOUND, "LEARNER_NOT_FOUND", "Aucun élève ne porte cet identifiant.");
        }
        return progress.progress(learnerId);
    }
}
