package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.UUID;

/** Les vérifications d'exercices de chaque élève. */
public interface ExerciseAttempts {

    void add(ExerciseAttempt attempt);

    /** Les vérifications d'un élève, de la plus récente à la plus ancienne. */
    List<ExerciseAttempt> findByUser(UUID userId);
}
