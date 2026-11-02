package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * Une tentative de quiz (FOR-08) : celui d'une leçon, ou l'évaluation de fin d'un parcours. Une
 * évaluation est créée à son tirage, puis corrigée une seule fois ; un quiz de leçon est créé déjà
 * corrigé. Le score et la réussite viennent de la correction (QuizGrading).
 */
public record QuizAttempt(
        UUID id,
        UUID userId,
        QuizKind kind,
        String lessonSlug,
        CourseLevel courseLevel,
        List<QuestionRef> questions,
        List<Integer> answers,
        Integer score,
        Boolean isPassed,
        Instant startedAt,
        Instant submittedAt) {

    public QuizAttempt {
        questions = List.copyOf(questions);
        answers = answers == null ? null : List.copyOf(answers);
        if ((kind == QuizKind.LESSON) != (lessonSlug != null)
                || (kind == QuizKind.EVALUATION) != (courseLevel != null)) {
            throw new IllegalArgumentException("Une tentative porte sur une leçon ou sur un parcours, selon son type");
        }
    }

    public boolean isSubmitted() {
        return submittedAt != null;
    }

    /** Une évaluation tirée au sort, pas encore corrigée. */
    public static QuizAttempt drawnEvaluation(
            UUID id, UUID userId, CourseLevel level, List<QuestionRef> questions, Instant now) {
        return new QuizAttempt(id, userId, QuizKind.EVALUATION, null, level, questions, null, null, null, now, null);
    }

    /** Le quiz d'une leçon, corrigé dès qu'il est envoyé. */
    public static QuizAttempt gradedLessonQuiz(
            UUID id, UUID userId, String lessonSlug, List<Integer> answers, QuizGrading grading, Instant now) {
        List<QuestionRef> refs = grading.answers().stream()
                .map(answer -> answer.question().ref())
                .toList();
        return new QuizAttempt(
                id,
                userId,
                QuizKind.LESSON,
                lessonSlug,
                null,
                refs,
                answers,
                grading.score(),
                grading.isPassed(),
                now,
                now);
    }

    /** La même évaluation, corrigée. */
    public QuizAttempt submitted(List<Integer> chosen, QuizGrading grading, Instant now) {
        return new QuizAttempt(
                id,
                userId,
                kind,
                lessonSlug,
                courseLevel,
                questions,
                chosen,
                grading.score(),
                grading.isPassed(),
                startedAt,
                now);
    }
}
