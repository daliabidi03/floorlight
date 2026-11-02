package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;

/** Les exercices pratiques des leçons (FOR-03). */
public interface Exercises {

    List<Exercise> findByLesson(String lessonSlug);

    Optional<Exercise> findByCode(String code);

    /** Tous les exercices, leçon après leçon. */
    List<Exercise> findAll();
}
