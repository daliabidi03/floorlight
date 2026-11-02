package tn.esprit.floorlight.learning.application;

import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.Academy;
import tn.esprit.floorlight.learning.domain.ExerciseAttempts;
import tn.esprit.floorlight.learning.domain.Exercises;
import tn.esprit.floorlight.learning.domain.LearningProgress;
import tn.esprit.floorlight.learning.domain.LessonReads;
import tn.esprit.floorlight.learning.domain.QuizAttempts;

/** La progression d'un élève (FOR-07), calculée à la demande depuis ses lectures et ses tentatives. */
@Service
public class LearningProgressQueries {

    private final Academy academy;
    private final LessonReads reads;
    private final QuizAttempts attempts;
    private final Exercises exercises;
    private final ExerciseAttempts exerciseAttempts;

    LearningProgressQueries(
            Academy academy,
            LessonReads reads,
            QuizAttempts attempts,
            Exercises exercises,
            ExerciseAttempts exerciseAttempts) {
        this.academy = academy;
        this.reads = reads;
        this.attempts = attempts;
        this.exercises = exercises;
        this.exerciseAttempts = exerciseAttempts;
    }

    @Transactional(readOnly = true)
    public LearningProgress progress(UUID userId) {
        return LearningProgress.of(
                academy.outlines(),
                academy.skillsByLesson(),
                reads.findByUser(userId),
                attempts.findSubmittedByUser(userId),
                exercises.findAll(),
                exerciseAttempts.findByUser(userId));
    }
}
