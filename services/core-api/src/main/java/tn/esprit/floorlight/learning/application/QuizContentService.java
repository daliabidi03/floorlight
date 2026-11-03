package tn.esprit.floorlight.learning.application;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.learning.application.ContentAudit.ContentAuthor;
import tn.esprit.floorlight.learning.application.LessonContentService.LessonDetail;
import tn.esprit.floorlight.learning.domain.ContentCheck;
import tn.esprit.floorlight.learning.domain.LearningContents;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableLesson;
import tn.esprit.floorlight.learning.domain.LearningContents.EditableQuestion;
import tn.esprit.floorlight.learning.domain.LessonLifecycle;
import tn.esprit.floorlight.learning.domain.QuizQuestion;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Les questions de quiz d'une leçon (ADM-03, ADR-027 D3) : une question modifiée est une nouvelle
 * question, l'ancienne est retirée ; les tentatives passées gardent celle qu'elles ont posée. Le
 * quiz d'une leçon publiée garde au moins 5 questions (FOR-08).
 */
@Service
public class QuizContentService {

    private final LearningContents contents;
    private final LessonContentService lessons;
    private final ContentAudit audit;
    private final Clock clock;

    QuizContentService(LearningContents contents, LessonContentService lessons, ContentAudit audit, Clock clock) {
        this.contents = contents;
        this.lessons = lessons;
        this.audit = audit;
        this.clock = clock;
    }

    @Transactional
    public LessonDetail add(
            ContentAuthor author,
            String slug,
            String prompt,
            List<String> choices,
            int answerIndex,
            String explanation) {
        lessons.existing(slug);
        QuizQuestion question = question(prompt, choices, answerIndex, explanation);
        int position = contents.nextQuestionPosition(slug);
        contents.insertQuestion(slug, position, question);
        audit.record(
                author,
                AuditAction.QUIZ_QUESTION_ADDED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("position", String.valueOf(position)));
        return lessons.lesson(slug);
    }

    @Transactional
    public LessonDetail replace(
            ContentAuthor author,
            String slug,
            int position,
            String prompt,
            List<String> choices,
            int answerIndex,
            String explanation) {
        lessons.existing(slug);
        requireActive(slug, position);
        QuizQuestion question = question(prompt, choices, answerIndex, explanation);
        Instant now = clock.instant();
        int replacement = contents.nextQuestionPosition(slug);
        contents.archiveQuestion(slug, position, now);
        contents.insertQuestion(slug, replacement, question);
        audit.record(
                author,
                AuditAction.QUIZ_QUESTION_REPLACED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("position", String.valueOf(position), "replacement", String.valueOf(replacement)));
        return lessons.lesson(slug);
    }

    @Transactional
    public LessonDetail archive(ContentAuthor author, String slug, int position) {
        EditableLesson lesson = lessons.existing(slug);
        requireActive(slug, position);
        long active = contents.questions(slug).stream()
                .filter(EditableQuestion::isActive)
                .count();
        LessonLifecycle.requireQuestionCanBeArchived(lesson.status(), (int) active);
        contents.archiveQuestion(slug, position, clock.instant());
        audit.record(
                author,
                AuditAction.QUIZ_QUESTION_ARCHIVED,
                ContentAudit.LESSON_TARGET,
                slug,
                Map.of("position", String.valueOf(position)));
        return lessons.lesson(slug);
    }

    private void requireActive(String slug, int position) {
        boolean isActive = contents.questions(slug).stream()
                .anyMatch(question -> question.position() == position && question.isActive());
        if (!isActive) {
            throw new BusinessException(
                    Kind.NOT_FOUND, "QUESTION_NOT_FOUND", "Cette question n'existe pas ou a déjà été retirée.");
        }
    }

    private static QuizQuestion question(String prompt, List<String> choices, int answerIndex, String explanation) {
        return ContentCheck.accepted(
                "QUESTION_INVALID",
                () -> new QuizQuestion(
                        prompt == null ? null : prompt.strip(),
                        choices == null
                                ? null
                                : choices.stream()
                                        .map(choice -> choice == null ? null : choice.strip())
                                        .toList(),
                        answerIndex,
                        explanation == null ? null : explanation.strip()));
    }
}
