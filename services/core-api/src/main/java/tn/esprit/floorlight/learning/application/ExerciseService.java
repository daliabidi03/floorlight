package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.ExerciseAttempt;
import tn.esprit.floorlight.learning.domain.ExerciseAttempts;
import tn.esprit.floorlight.learning.domain.ExerciseGrader;
import tn.esprit.floorlight.learning.domain.ExerciseResult;
import tn.esprit.floorlight.learning.domain.Exercises;
import tn.esprit.floorlight.learning.domain.LearnerActivitySource;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Exercices pratiques (FOR-03, ADR-023 D11) : la consigne d'une leçon, et la correction automatique
 * sur ce que l'élève a fait dans le simulateur. Chaque vérification est gardée (progression).
 */
@Service
public class ExerciseService {

    private final Exercises exercises;
    private final ExerciseAttempts attempts;
    private final LearnerActivitySource activity;
    private final Clock clock;

    ExerciseService(Exercises exercises, ExerciseAttempts attempts, LearnerActivitySource activity, Clock clock) {
        this.exercises = exercises;
        this.attempts = attempts;
        this.activity = activity;
        this.clock = clock;
    }

    /** Un exercice, réussi ou non par cet élève, et sa dernière vérification s'il y en a une. */
    public record ExerciseView(Exercise exercise, boolean isPassed, Optional<ExerciseAttempt> lastAttempt) {}

    @Transactional(readOnly = true)
    public List<ExerciseView> exercisesOf(UUID userId, String lessonSlug) {
        List<ExerciseAttempt> mine = attempts.findByUser(userId);
        return exercises.findByLesson(lessonSlug).stream()
                .map(exercise -> {
                    List<ExerciseAttempt> ofExercise = mine.stream()
                            .filter(attempt -> attempt.exerciseCode().equals(exercise.code()))
                            .toList();
                    return new ExerciseView(
                            exercise,
                            ofExercise.stream().anyMatch(ExerciseAttempt::isPassed),
                            ofExercise.stream().findFirst());
                })
                .toList();
    }

    /** Corrige l'exercice sur l'état du compte à cet instant, et garde la vérification. */
    @Transactional
    public ExerciseAttempt check(UUID userId, String code) {
        Exercise exercise = exercises
                .findByCode(code)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "EXERCISE_NOT_FOUND", "Cet exercice n'existe pas ou plus."));
        ExerciseResult result = ExerciseGrader.grade(exercise, activity.activityOf(userId));
        Instant now = clock.instant();
        ExerciseAttempt attempt =
                new ExerciseAttempt(UUID.randomUUID(), userId, code, result.isPassed(), result.explanation(), now);
        attempts.add(attempt);
        return attempt;
    }
}
