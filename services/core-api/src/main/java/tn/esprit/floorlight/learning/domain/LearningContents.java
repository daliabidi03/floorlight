package tn.esprit.floorlight.learning.domain;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

/**
 * Les contenus pédagogiques tels que le formateur les gère (ADM-03, ADR-027) : brouillons et
 * leçons archivées compris, questions et exercices retirés compris. Les élèves, eux, lisent par
 * {@link Academy}, {@link QuizQuestions} et {@link Exercises}.
 */
public interface LearningContents {

    List<CourseText> courses();

    /** {@code false} si le parcours n'existe pas. */
    boolean updateCourse(CourseText course, Instant now);

    /** Toutes les leçons, par parcours puis par rang. */
    List<LessonEntry> lessons();

    Optional<EditableLesson> findLesson(String slug);

    Set<String> lessonSlugs();

    int nextPosition(CourseLevel level);

    /** Une nouvelle leçon, en brouillon, version 1. */
    void insertLesson(CourseLevel level, int position, Lesson lesson, Instant now);

    /** {@code false} si la version a changé depuis la lecture : rien n'est écrit. */
    boolean updateLesson(Lesson lesson, int expectedVersion, Instant now);

    void setStatus(String slug, LessonStatus status, Instant now);

    /** La leçon juste au-dessus ({@code isAbove}) ou au-dessous dans son parcours, tous états compris. */
    Optional<String> neighbour(String slug, boolean isAbove);

    /** Échange les rangs de deux leçons d'un même parcours, dans la transaction en cours. */
    void swapPositions(String first, String second, Instant now);

    List<EditableQuestion> questions(String slug);

    int nextQuestionPosition(String slug);

    void insertQuestion(String slug, int position, QuizQuestion question);

    /** {@code false} si la question n'existe pas ou est déjà retirée. */
    boolean archiveQuestion(String slug, int position, Instant now);

    List<EditableExercise> exercises(String slug);

    Optional<EditableExercise> findExercise(String code);

    Set<String> exerciseCodes();

    int nextExercisePosition(String slug);

    void insertExercise(Exercise exercise, int position);

    void updateExercise(Exercise exercise);

    /** {@code archivedAt} nul : l'exercice revient dans sa leçon. */
    void setExerciseArchivedAt(String code, Instant archivedAt);

    /** Le titre et le résumé d'un parcours (les trois niveaux sont fixes). */
    record CourseText(CourseLevel level, String title, String summary) {

        private static final int MAX_TITLE_LENGTH = 60;
        private static final int MAX_SUMMARY_LENGTH = 300;

        public CourseText {
            if (level == null) {
                throw new IllegalArgumentException("Parcours sans niveau");
            }
            if (title == null || title.isBlank() || title.strip().length() > MAX_TITLE_LENGTH) {
                throw new IllegalArgumentException("Titre du parcours : de 1 à " + MAX_TITLE_LENGTH + " caractères");
            }
            if (summary == null || summary.isBlank() || summary.strip().length() > MAX_SUMMARY_LENGTH) {
                throw new IllegalArgumentException("Résumé du parcours : de 1 à " + MAX_SUMMARY_LENGTH + " caractères");
            }
            title = title.strip();
            summary = summary.strip();
        }
    }

    /** Une ligne de la liste des leçons du formateur. */
    record LessonEntry(
            CourseLevel level,
            int position,
            String slug,
            String title,
            LessonStatus status,
            int version,
            int activeQuestions,
            int activeExercises,
            LessonAssetClass assetClass,
            Instant updatedAt) {}

    record EditableLesson(PlacedLesson placed, LessonStatus status, int version, Instant updatedAt) {}

    /** {@code archivedAt} : nul tant que la question est posée. */
    record EditableQuestion(int position, QuizQuestion question, Instant archivedAt) {

        public boolean isActive() {
            return archivedAt == null;
        }
    }

    record EditableExercise(Exercise exercise, int position, Instant archivedAt) {

        public boolean isActive() {
            return archivedAt == null;
        }
    }
}
