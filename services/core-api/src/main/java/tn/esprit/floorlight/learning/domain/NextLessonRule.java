package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.learning.domain.LearningProgress.CourseProgress;
import tn.esprit.floorlight.learning.domain.LearningProgress.LessonState;

/**
 * Ce qu'il reste à faire dans l'Académie, d'après la progression réelle : la règle de l'écran de
 * l'Académie ({@code academy/utils/next-step.ts}), écrite une seconde fois pour le Command Center.
 * Les parcours se lisent dans l'ordre de leur niveau.
 */
public final class NextLessonRule {

    /**
     * La prochaine étape : une leçon ({@code lessonSlug} présent) ou l'évaluation du parcours.
     *
     * @param position place de la leçon dans le parcours, à partir de 1 ; 0 pour l'évaluation
     */
    public record NextStep(
            CourseLevel courseLevel,
            String courseTitle,
            Optional<String> lessonSlug,
            Optional<String> lessonTitle,
            int position,
            int lessonCount,
            int passedCount) {}

    private NextLessonRule() {}

    public static Optional<NextStep> nextOf(LearningProgress progress) {
        List<CourseProgress> courses = progress.courses().stream()
                .sorted((left, right) ->
                        left.course().level().compareTo(right.course().level()))
                .toList();
        for (CourseProgress course : courses) {
            Optional<NextStep> next = nextIn(course);
            if (next.isPresent()) {
                return next;
            }
        }
        return Optional.empty();
    }

    private static Optional<NextStep> nextIn(CourseProgress course) {
        List<LessonState> lessons = course.lessons();
        int passed = (int) course.passedCount();
        for (int index = 0; index < lessons.size(); index++) {
            LessonState state = lessons.get(index);
            if (!state.isPassed()) {
                return Optional.of(new NextStep(
                        course.course().level(),
                        course.course().title(),
                        Optional.of(state.lesson().slug()),
                        Optional.of(state.lesson().title()),
                        index + 1,
                        lessons.size(),
                        passed));
            }
        }
        boolean isEvaluationPassed =
                course.evaluation() != null && course.evaluation().isPassed();
        if (isEvaluationPassed) {
            return Optional.empty();
        }
        return Optional.of(new NextStep(
                course.course().level(),
                course.course().title(),
                Optional.empty(),
                Optional.empty(),
                0,
                lessons.size(),
                passed));
    }
}
