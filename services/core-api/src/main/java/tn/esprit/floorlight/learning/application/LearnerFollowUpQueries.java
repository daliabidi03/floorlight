package tn.esprit.floorlight.learning.application;

import java.text.Collator;
import java.time.Clock;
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
import tn.esprit.floorlight.learning.domain.ClassroomOverview;
import tn.esprit.floorlight.learning.domain.ClassroomOverview.LearnerRecord;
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
    private final Clock clock;

    LearnerFollowUpQueries(
            ClientAccounts clients, LearnerSummaries summaries, LearningProgressQueries progress, Clock clock) {
        this.clients = clients;
        this.summaries = summaries;
        this.progress = progress;
        this.clock = clock;
    }

    public record Learner(UUID id, String displayName, boolean isDemo, LearnerSummary summary) {}

    /**
     * Les plus récemment actifs d'abord, puis ceux qui n'ont rien fait, par pseudonyme. Les clients
     * réels seulement, sauf demande : ni client synthétique de démonstration, ni compte d'essai
     * (EXT-242, la même population que les statistiques).
     */
    @Transactional(readOnly = true)
    public List<Learner> learners(boolean includeTrialAccounts) {
        Map<UUID, LearnerSummary> byLearner = summaries.all();
        Collator french = Collator.getInstance(Locale.FRENCH);
        return clients.all().stream()
                .filter(client -> !"DELETED".equals(client.status()))
                .filter(client -> includeTrialAccounts || (!client.isDemo() && !client.isTestAccount()))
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

    /**
     * La classe en un coup d'œil, pour le tableau de bord du formateur (EXT-126) : la progression de
     * chaque apprenant, résumée. Une lecture par apprenant : la classe d'une école reste petite.
     */
    @Transactional(readOnly = true)
    public ClassroomOverview overview(boolean includeTrialAccounts) {
        List<LearnerRecord> records = learners(includeTrialAccounts).stream()
                .map(learner -> new LearnerRecord(
                        learner.id(),
                        learner.displayName(),
                        learner.summary().lastActivityAt(),
                        progress.progress(learner.id())))
                .toList();
        return ClassroomOverview.of(records, clock.instant());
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
