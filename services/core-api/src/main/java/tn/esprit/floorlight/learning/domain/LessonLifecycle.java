package tn.esprit.floorlight.learning.domain;

import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Les règles de vie d'une leçon et de son quiz (ADR-027 D2, D3) : ce qui est montré aux élèves
 * garde toujours un quiz d'au moins 5 questions (FOR-08). Chaque refus dit pourquoi.
 */
public final class LessonLifecycle {

    /** FOR-08 : un quiz d'au moins 5 questions par leçon. */
    public static final int MIN_QUIZ_QUESTIONS = 5;

    private LessonLifecycle() {}

    /** Publier un brouillon, ou rétablir une leçon archivée : elle redevient visible des élèves. */
    public static LessonStatus publish(LessonStatus current, int activeQuestions) {
        if (current == LessonStatus.PUBLISHED) {
            throw new BusinessException(Kind.CONFLICT, "LESSON_ALREADY_PUBLISHED", "Cette leçon est déjà publiée.");
        }
        if (activeQuestions < MIN_QUIZ_QUESTIONS) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "LESSON_QUIZ_TOO_SHORT",
                    "Une leçon publiée a un quiz d'au moins " + MIN_QUIZ_QUESTIONS + " questions ; celle-ci en a "
                            + activeQuestions + ".");
        }
        return LessonStatus.PUBLISHED;
    }

    /**
     * Archiver : la leçon quitte les élèves ; lectures, tentatives et compétences restent. Un
     * parcours garde au moins {@link Course#MIN_LESSONS} leçons publiées (FOR-01).
     *
     * @param publishedInCourse leçons publiées de son parcours, elle comprise si elle l'est
     */
    public static LessonStatus archive(LessonStatus current, int publishedInCourse) {
        if (current == LessonStatus.ARCHIVED) {
            throw new BusinessException(Kind.CONFLICT, "LESSON_ALREADY_ARCHIVED", "Cette leçon est déjà archivée.");
        }
        if (current == LessonStatus.PUBLISHED && publishedInCourse <= Course.MIN_LESSONS) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "COURSE_TOO_SHORT",
                    "Un parcours garde au moins " + Course.MIN_LESSONS
                            + " leçons publiées : publiez-en une autre avant d'archiver celle-ci.");
        }
        return LessonStatus.ARCHIVED;
    }

    /** Retirer une question : refusé si une leçon publiée passait sous le minimum de FOR-08. */
    public static void requireQuestionCanBeArchived(LessonStatus status, int activeQuestions) {
        if (status == LessonStatus.PUBLISHED && activeQuestions <= MIN_QUIZ_QUESTIONS) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST,
                    "LESSON_QUIZ_TOO_SHORT",
                    "Le quiz d'une leçon publiée garde au moins " + MIN_QUIZ_QUESTIONS
                            + " questions : ajoutez-en une avant d'en retirer une.");
        }
    }
}
