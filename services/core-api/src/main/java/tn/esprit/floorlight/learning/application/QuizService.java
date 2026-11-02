package tn.esprit.floorlight.learning.application;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.random.RandomGenerator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.domain.Academy;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.EvaluationDraw;
import tn.esprit.floorlight.learning.domain.LessonReads;
import tn.esprit.floorlight.learning.domain.QuestionRef;
import tn.esprit.floorlight.learning.domain.QuizAttempt;
import tn.esprit.floorlight.learning.domain.QuizAttempts;
import tn.esprit.floorlight.learning.domain.QuizGrading;
import tn.esprit.floorlight.learning.domain.QuizKind;
import tn.esprit.floorlight.learning.domain.QuizQuestions;
import tn.esprit.floorlight.learning.domain.QuizRules;
import tn.esprit.floorlight.learning.domain.StoredQuestion;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Quiz des leçons et évaluations de fin de parcours (FOR-08, ADR-023 D8), corrigés par le serveur ;
 * lecture des leçons (FOR-07). Chaque élève ne voit et ne corrige que ses propres tentatives.
 */
@Service
public class QuizService {

    private final Academy academy;
    private final QuizQuestions questions;
    private final QuizAttempts attempts;
    private final LessonReads reads;
    private final Clock clock;
    private final RandomGenerator random = new SecureRandom();

    QuizService(Academy academy, QuizQuestions questions, QuizAttempts attempts, LessonReads reads, Clock clock) {
        this.academy = academy;
        this.questions = questions;
        this.attempts = attempts;
        this.reads = reads;
        this.clock = clock;
    }

    /** Une évaluation tirée au sort : la tentative à rendre et ses questions, sans les réponses. */
    public record DrawnEvaluation(QuizAttempt attempt, List<StoredQuestion> questions) {}

    @Transactional(readOnly = true)
    public List<StoredQuestion> lessonQuiz(String lessonSlug) {
        List<StoredQuestion> quiz = questions.findByLesson(lessonSlug);
        if (quiz.isEmpty()) {
            throw lessonNotFound();
        }
        return quiz;
    }

    @Transactional
    public QuizGrading submitLessonQuiz(UUID userId, String lessonSlug, List<Integer> answers) {
        QuizGrading grading = grade(QuizKind.LESSON, lessonQuiz(lessonSlug), answers);
        attempts.add(
                QuizAttempt.gradedLessonQuiz(UUID.randomUUID(), userId, lessonSlug, answers, grading, clock.instant()));
        return grading;
    }

    @Transactional
    public DrawnEvaluation startEvaluation(UUID userId, CourseLevel level) {
        List<StoredQuestion> pool = questions.findByCourse(level);
        List<QuestionRef> drawn = EvaluationDraw.draw(
                pool.stream().map(StoredQuestion::ref).toList(), QuizRules.EVALUATION_QUESTION_COUNT, random);
        QuizAttempt attempt = QuizAttempt.drawnEvaluation(UUID.randomUUID(), userId, level, drawn, clock.instant());
        attempts.add(attempt);
        return new DrawnEvaluation(attempt, questions.findByRefs(drawn));
    }

    @Transactional
    public QuizGrading submitEvaluation(UUID userId, UUID attemptId, List<Integer> answers) {
        QuizAttempt attempt = attempts.findById(attemptId)
                .filter(found -> found.userId().equals(userId) && found.kind() == QuizKind.EVALUATION)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND, "EVALUATION_NOT_FOUND", "Cette évaluation n'existe pas ou plus."));
        if (attempt.isSubmitted()) {
            throw alreadySubmitted();
        }
        QuizGrading grading = grade(QuizKind.EVALUATION, questions.findByRefs(attempt.questions()), answers);
        Instant now = clock.instant();
        if (!attempts.submit(attempt.submitted(answers, grading, now))) {
            throw alreadySubmitted();
        }
        return grading;
    }

    /** Note la première lecture d'une leçon ; une relecture ne change rien. */
    @Transactional
    public void markRead(UUID userId, String lessonSlug) {
        if (academy.findLesson(lessonSlug).isEmpty()) {
            throw lessonNotFound();
        }
        reads.markRead(userId, lessonSlug, clock.instant());
    }

    private static QuizGrading grade(QuizKind kind, List<StoredQuestion> quiz, List<Integer> answers) {
        try {
            return QuizGrading.grade(kind, quiz, answers);
        } catch (IllegalArgumentException exception) {
            throw new BusinessException(Kind.INVALID_REQUEST, "INVALID_ANSWERS", exception.getMessage());
        }
    }

    private static BusinessException lessonNotFound() {
        return new BusinessException(Kind.NOT_FOUND, "LESSON_NOT_FOUND", "Cette leçon n'existe pas ou plus.");
    }

    private static BusinessException alreadySubmitted() {
        return new BusinessException(
                Kind.CONFLICT,
                "EVALUATION_ALREADY_SUBMITTED",
                "Cette évaluation a déjà été corrigée : recommencez-en une.");
    }
}
