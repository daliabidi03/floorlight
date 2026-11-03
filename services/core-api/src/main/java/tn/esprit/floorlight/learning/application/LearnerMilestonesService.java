package tn.esprit.floorlight.learning.application;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.LearnerMilestones;
import tn.esprit.floorlight.learning.domain.LessonReads;
import tn.esprit.floorlight.learning.domain.QuizAttempt;
import tn.esprit.floorlight.learning.domain.QuizAttempts;
import tn.esprit.floorlight.learning.domain.QuizKind;

/** Les étapes datées d'un élève (ADR-026 D5) : leçons lues, quiz et évaluations réussis une première fois. */
@Component
class LearnerMilestonesService implements LearnerMilestones {

    private final LessonReads reads;
    private final QuizAttempts attempts;

    LearnerMilestonesService(LessonReads reads, QuizAttempts attempts) {
        this.reads = reads;
        this.attempts = attempts;
    }

    @Override
    @Transactional(readOnly = true)
    public Milestones of(UUID userId) {
        List<QuizAttempt> passed = attempts.findSubmittedByUser(userId).stream()
                .filter(attempt -> Boolean.TRUE.equals(attempt.isPassed()))
                .toList();
        return new Milestones(
                List.copyOf(reads.findByUser(userId).values()),
                firstPassOf(passed, QuizKind.LESSON, QuizAttempt::lessonSlug),
                firstPassOf(
                        passed,
                        QuizKind.EVALUATION,
                        attempt -> attempt.courseLevel().name()));
    }

    /** La première réussite de chaque leçon, ou de chaque parcours : réussir deux fois ne compte qu'une. */
    private static List<Instant> firstPassOf(
            List<QuizAttempt> passed, QuizKind kind, Function<QuizAttempt, String> subject) {
        Map<String, Instant> firstPasses = passed.stream()
                .filter(attempt -> attempt.kind() == kind)
                .collect(Collectors.toMap(subject, QuizAttempt::submittedAt, BinaryOperator.minBy(Instant::compareTo)));
        return List.copyOf(firstPasses.values());
    }
}
