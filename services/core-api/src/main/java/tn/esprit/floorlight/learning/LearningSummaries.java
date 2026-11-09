package tn.esprit.floorlight.learning;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/**
 * API du module « Formation » pour le suivi des joueurs (EXT-48) : les leçons lues par chaque
 * utilisateur et sa dernière activité dans l'Académie. Lecture seule.
 */
public interface LearningSummaries {

    /** Les utilisateurs qui ont au moins une activité dans l'Académie ; les autres n'y figurent pas. */
    Map<UUID, LessonActivity> all();

    /**
     * @param lessonsRead leçons lues, une fois chacune
     * @param lastActivityAt dernière lecture, tentative de quiz ou vérification d'exercice
     */
    record LessonActivity(int lessonsRead, Instant lastActivityAt) {}
}
