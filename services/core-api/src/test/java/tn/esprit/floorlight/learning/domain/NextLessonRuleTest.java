package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.LearningProgress.CourseProgress;
import tn.esprit.floorlight.learning.domain.LearningProgress.EvaluationState;
import tn.esprit.floorlight.learning.domain.LearningProgress.LessonState;

/** La prochaine étape de l'Académie (EXT-243, B.5), la règle de l'écran de l'Académie. */
class NextLessonRuleTest {

    private static LessonOutline lesson(String slug) {
        return new LessonOutline(slug, "Leçon " + slug, "Résumé", 10, LessonAssetClass.EQUITY);
    }

    private static CourseProgress course(CourseLevel level, EvaluationState evaluation, boolean... passed) {
        List<LessonOutline> outlines = new ArrayList<>();
        List<LessonState> states = new ArrayList<>();
        for (int index = 0; index < passed.length; index++) {
            LessonOutline outline = lesson(level.name().toLowerCase() + "-" + (index + 1));
            outlines.add(outline);
            states.add(new LessonState(outline, passed[index] ? Instant.EPOCH : null, null, null, passed[index]));
        }
        return new CourseProgress(
                new CourseOutline(level, "Parcours " + level.name(), "Résumé", outlines), states, evaluation, 0, 0);
    }

    private static LearningProgress progress(CourseProgress... courses) {
        return new LearningProgress(List.of(courses), List.of(), List.of());
    }

    @Test
    void theFirstLessonNotYetPassedOfTheFirstUnfinishedCourse() {
        LearningProgress learner = progress(
                course(CourseLevel.INTERMEDIATE, null, false, false),
                course(CourseLevel.BEGINNER, null, true, true, false, true));

        assertThat(NextLessonRule.nextOf(learner)).hasValueSatisfying(next -> {
            assertThat(next.courseLevel()).isEqualTo(CourseLevel.BEGINNER);
            assertThat(next.lessonSlug()).contains("beginner-3");
            assertThat(next.position()).isEqualTo(3);
            assertThat(next.lessonCount()).isEqualTo(4);
            assertThat(next.passedCount()).isEqualTo(3);
        });
    }

    @Test
    void allLessonsPassedMeansTheEvaluationOfTheCourse() {
        LearningProgress learner =
                progress(course(CourseLevel.BEGINNER, new EvaluationState(5, 10, false), true, true));

        assertThat(NextLessonRule.nextOf(learner)).hasValueSatisfying(next -> {
            assertThat(next.lessonSlug()).isEmpty();
            assertThat(next.position()).isZero();
        });
    }

    @Test
    void aPassedEvaluationFinishesTheCourseAndNothingIsLeftAtTheEnd() {
        LearningProgress learner = progress(
                course(CourseLevel.BEGINNER, new EvaluationState(9, 10, true), true),
                course(CourseLevel.INTERMEDIATE, new EvaluationState(8, 10, true), true));

        assertThat(NextLessonRule.nextOf(learner)).isEmpty();
    }
}
