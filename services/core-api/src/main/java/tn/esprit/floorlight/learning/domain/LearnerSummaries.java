package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * Le résumé de l'apprentissage de chaque élève (ADR-027 D5), pour le suivi du formateur : comptés
 * sur l'historique, comme « Ma progression » (FOR-07).
 */
public interface LearnerSummaries {

    /** Les élèves qui ont au moins une activité dans l'Académie ; les autres n'y figurent pas. */
    Map<UUID, LearnerSummary> all();

    /**
     * @param lessonsRead leçons lues, une fois chacune
     * @param lessonQuizzesPassed leçons dont le quiz a été réussi au moins une fois
     * @param evaluationsPassed parcours dont l'évaluation finale a été réussie
     * @param exercisesPassed exercices réussis au moins une fois
     * @param lastActivityAt dernière lecture, tentative de quiz ou vérification d'exercice
     */
    record LearnerSummary(
            int lessonsRead,
            int lessonQuizzesPassed,
            int evaluationsPassed,
            int exercisesPassed,
            Instant lastActivityAt) {

        public static final LearnerSummary NONE = new LearnerSummary(0, 0, 0, 0, null);
    }
}
