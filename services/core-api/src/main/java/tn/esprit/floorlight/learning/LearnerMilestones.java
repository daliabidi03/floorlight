package tn.esprit.floorlight.learning;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * API du module « Formation » pour l'Arène (FOR-06, ADR-026 D5) : les étapes datées d'un élève,
 * pour ses défis. Lecture seule.
 */
public interface LearnerMilestones {

    Milestones of(UUID userId);

    /**
     * @param lessonsRead première lecture de chaque leçon
     * @param lessonQuizzesPassed première réussite du quiz de chaque leçon
     * @param evaluationsPassed première réussite de l'évaluation finale de chaque parcours
     */
    record Milestones(List<Instant> lessonsRead, List<Instant> lessonQuizzesPassed, List<Instant> evaluationsPassed) {

        public Milestones {
            lessonsRead = List.copyOf(lessonsRead);
            lessonQuizzesPassed = List.copyOf(lessonQuizzesPassed);
            evaluationsPassed = List.copyOf(evaluationsPassed);
        }
    }
}
