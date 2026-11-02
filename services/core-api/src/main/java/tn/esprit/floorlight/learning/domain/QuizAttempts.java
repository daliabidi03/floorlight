package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Les tentatives de quiz et d'évaluation de chaque élève. */
public interface QuizAttempts {

    void add(QuizAttempt attempt);

    /** Enregistre la correction d'une évaluation ; faux si elle était déjà corrigée. */
    boolean submit(QuizAttempt attempt);

    Optional<QuizAttempt> findById(UUID attemptId);

    /** Les tentatives corrigées d'un élève, de la plus récente à la plus ancienne. */
    List<QuizAttempt> findSubmittedByUser(UUID userId);
}
