package tn.esprit.floorlight.learning.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.learning.domain.LearningProgress.CourseProgress;

/**
 * La classe en un coup d'œil, pour le tableau de bord du formateur (EXT-126, F-EXT-18) : combien
 * d'apprenants, combien sont actifs, la progression moyenne de chaque parcours, et ceux qui
 * échouent à plusieurs quiz. Calculée sur la progression de chacun, la même que « Ma progression ».
 *
 * @param learnerCount apprenants suivis (comptes clients non supprimés)
 * @param activeLearnerCount apprenants dont la dernière activité a moins de {@link #ACTIVE_WINDOW_DAYS} jours
 */
public record ClassroomOverview(
        int learnerCount, int activeLearnerCount, List<CourseAverage> courses, List<StrugglingLearner> struggling) {

    /** Un apprenant est actif s'il a lu, répondu à un quiz ou vérifié un exercice dans cette fenêtre. */
    public static final int ACTIVE_WINDOW_DAYS = 7;

    /** En difficulté : au moins ce nombre de leçons dont le quiz a été tenté sans être réussi. */
    public static final int STRUGGLING_FAILED_QUIZZES = 2;

    /** Les apprenants en difficulté montrés, les plus en difficulté d'abord. */
    public static final int STRUGGLING_SHOWN = 5;

    public ClassroomOverview {
        courses = List.copyOf(courses);
        struggling = List.copyOf(struggling);
    }

    /** Un apprenant, sa dernière activité (nulle s'il n'a rien fait) et sa progression. */
    public record LearnerRecord(UUID id, String displayName, Instant lastActivityAt, LearningProgress progress) {}

    /**
     * @param startedCount apprenants qui ont lu au moins une leçon du parcours
     * @param averagePassedShare part moyenne des leçons validées (quiz réussi), entre 0 et 1, parmi
     *     ceux qui ont commencé ; nulle si personne n'a commencé
     */
    public record CourseAverage(
            CourseLevel level, String title, int lessonCount, int startedCount, Double averagePassedShare) {}

    /** @param failedQuizCount leçons dont le quiz a été tenté sans être réussi */
    public record StrugglingLearner(UUID id, String displayName, int failedQuizCount, Instant lastActivityAt) {}

    public static ClassroomOverview of(List<LearnerRecord> learners, Instant now) {
        Instant activeSince = now.minus(Duration.ofDays(ACTIVE_WINDOW_DAYS));
        int active = (int) learners.stream()
                .filter(learner -> learner.lastActivityAt() != null
                        && !learner.lastActivityAt().isBefore(activeSince))
                .count();
        return new ClassroomOverview(learners.size(), active, courseAverages(learners), struggling(learners));
    }

    private static List<CourseAverage> courseAverages(List<LearnerRecord> learners) {
        if (learners.isEmpty()) {
            return List.of();
        }
        List<CourseProgress> outline = learners.getFirst().progress().courses();
        return outline.stream().map(course -> courseAverage(course, learners)).toList();
    }

    private static CourseAverage courseAverage(CourseProgress model, List<LearnerRecord> learners) {
        CourseLevel level = model.course().level();
        int lessonCount = model.course().lessons().size();
        List<CourseProgress> started = learners.stream()
                .flatMap(learner -> learner.progress().courses().stream())
                .filter(course -> course.course().level() == level && course.readCount() > 0)
                .toList();
        Double average = started.isEmpty() || lessonCount == 0
                ? null
                : started.stream()
                        .mapToDouble(course -> (double) course.passedCount() / lessonCount)
                        .average()
                        .orElse(0);
        return new CourseAverage(level, model.course().title(), lessonCount, started.size(), average);
    }

    private static List<StrugglingLearner> struggling(List<LearnerRecord> learners) {
        return learners.stream()
                .map(learner -> new StrugglingLearner(
                        learner.id(),
                        learner.displayName(),
                        failedQuizCount(learner.progress()),
                        learner.lastActivityAt()))
                .filter(learner -> learner.failedQuizCount() >= STRUGGLING_FAILED_QUIZZES)
                .sorted(Comparator.comparingInt(StrugglingLearner::failedQuizCount)
                        .reversed()
                        .thenComparing(
                                StrugglingLearner::lastActivityAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(STRUGGLING_SHOWN)
                .toList();
    }

    /** Les leçons dont le quiz a un meilleur score sans avoir jamais été réussi. */
    static int failedQuizCount(LearningProgress progress) {
        return (int) progress.courses().stream()
                .flatMap(course -> course.lessons().stream())
                .filter(lesson -> lesson.bestScore() != null && !lesson.isPassed())
                .count();
    }
}
