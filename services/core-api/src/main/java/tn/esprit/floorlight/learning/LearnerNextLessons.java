package tn.esprit.floorlight.learning;

import java.util.Optional;
import java.util.UUID;

/**
 * La prochaine étape de l'Académie d'un apprenant (Command Center, EXT-243, B.5) : la même règle
 * que l'Académie. La première leçon non validée du premier parcours qui n'est pas fini, ou
 * l'évaluation de ce parcours quand toutes ses leçons sont validées.
 */
public interface LearnerNextLessons {

    /** Vide quand les trois parcours sont faits. */
    Optional<NextLesson> nextOf(UUID learnerId);

    /**
     * @param courseLevel {@code BEGINNER}, {@code INTERMEDIATE} ou {@code ADVANCED}
     * @param lessonSlug vide pour l'évaluation du parcours
     * @param position place de la leçon dans le parcours, à partir de 1 ; 0 pour l'évaluation
     * @param passedCount leçons validées du parcours
     */
    record NextLesson(
            String courseLevel,
            String courseTitle,
            Optional<String> lessonSlug,
            Optional<String> lessonTitle,
            int position,
            int lessonCount,
            int passedCount) {}
}
