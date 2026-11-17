package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.ClassroomOverview.LearnerRecord;
import tn.esprit.floorlight.learning.domain.LearningProgress.CourseProgress;
import tn.esprit.floorlight.learning.domain.LearningProgress.LessonState;

/**
 * La classe en un coup d'œil (EXT-126, F-EXT-18), sur un exemple calculé à la main : quatre leçons
 * au parcours Débutant, deux au parcours Intermédiaire, trois apprenants.
 */
class ClassroomOverviewTest {

    private static final Instant NOW = Instant.parse("2026-11-16T12:00:00Z");
    private static final Instant READ = Instant.parse("2026-11-01T10:00:00Z");
    private static final int PASSED_SCORE = 5;
    private static final int FAILED_SCORE = 2;
    private static final int QUESTIONS = 5;

    private static final List<LessonOutline> BEGINNER_LESSONS =
            List.of(lesson("b1"), lesson("b2"), lesson("b3"), lesson("b4"));
    private static final List<LessonOutline> INTERMEDIATE_LESSONS = List.of(lesson("i1"), lesson("i2"));
    private static final CourseOutline BEGINNER =
            new CourseOutline(CourseLevel.BEGINNER, "Débutant", "", BEGINNER_LESSONS);
    private static final CourseOutline INTERMEDIATE =
            new CourseOutline(CourseLevel.INTERMEDIATE, "Intermédiaire", "", INTERMEDIATE_LESSONS);

    private static LessonOutline lesson(String slug) {
        return new LessonOutline(slug, slug, "", 5, null);
    }

    /** Une leçon : non lue (« - »), lue (« r »), quiz réussi (« p ») ou quiz raté (« f »). */
    private static LessonState state(LessonOutline lesson, char mark) {
        return switch (mark) {
            case 'r' -> new LessonState(lesson, READ, null, null, false);
            case 'p' -> new LessonState(lesson, READ, PASSED_SCORE, QUESTIONS, true);
            case 'f' -> new LessonState(lesson, READ, FAILED_SCORE, QUESTIONS, false);
            default -> new LessonState(lesson, null, null, null, false);
        };
    }

    private static CourseProgress course(CourseOutline outline, String marks) {
        List<LessonState> states = new java.util.ArrayList<>();
        for (int index = 0; index < outline.lessons().size(); index++) {
            states.add(state(outline.lessons().get(index), marks.charAt(index)));
        }
        return new CourseProgress(outline, states, null, 0, 0);
    }

    private static LearnerRecord learner(String name, Instant last, String beginner, String intermediate) {
        LearningProgress progress = new LearningProgress(
                List.of(course(BEGINNER, beginner), course(INTERMEDIATE, intermediate)), List.of(), List.of());
        return new LearnerRecord(UUID.nameUUIDFromBytes(name.getBytes()), name, last, progress);
    }

    @Test
    void itCountsActiveLearnersAveragesEachCourseAndNamesThoseWhoStruggle() {
        LearnerRecord amira = learner("amira", Instant.parse("2026-11-15T09:00:00Z"), "pppr", "--");
        LearnerRecord brahim = learner("brahim", Instant.parse("2026-11-02T09:00:00Z"), "pff-", "f-");
        LearnerRecord chiraz = learner("chiraz", null, "----", "--");

        ClassroomOverview overview = ClassroomOverview.of(List.of(amira, brahim, chiraz), NOW);

        assertThat(overview.learnerCount()).isEqualTo(3);
        // Amira (hier) est active ; Brahim (14 jours) ne l'est plus ; Chiraz n'a rien fait
        assertThat(overview.activeLearnerCount()).isEqualTo(1);
        // Débutant : Amira 3/4, Brahim 1/4 → (0,75 + 0,25)/2 = 0,5 ; Chiraz n'a pas commencé
        assertThat(overview.courses().getFirst().startedCount()).isEqualTo(2);
        assertThat(overview.courses().getFirst().averagePassedShare()).isCloseTo(0.5, within(1e-9));
        // Intermédiaire : seul Brahim a commencé, 0/2 validée → 0
        assertThat(overview.courses().get(1).startedCount()).isEqualTo(1);
        assertThat(overview.courses().get(1).averagePassedShare()).isCloseTo(0.0, within(1e-9));
        // Brahim a raté trois quiz (b2, b3, i1) : en difficulté ; Amira, aucun
        assertThat(overview.struggling()).singleElement().satisfies(learner -> {
            assertThat(learner.displayName()).isEqualTo("brahim");
            assertThat(learner.failedQuizCount()).isEqualTo(3);
        });
    }

    @Test
    void aCourseNobodyStartedHasNoAverageRatherThanZero() {
        LearnerRecord chiraz = learner("chiraz", null, "----", "--");

        ClassroomOverview overview = ClassroomOverview.of(List.of(chiraz), NOW);

        assertThat(overview.courses()).allSatisfy(course -> {
            assertThat(course.startedCount()).isZero();
            assertThat(course.averagePassedShare()).isNull();
        });
        assertThat(overview.struggling()).isEmpty();
    }

    @Test
    void anEmptyClassroomHasNothingToAverage() {
        ClassroomOverview overview = ClassroomOverview.of(List.of(), NOW);

        assertThat(overview.learnerCount()).isZero();
        assertThat(overview.courses()).isEmpty();
    }

    @Test
    void oneFailedQuizIsNotYetStruggling() {
        LearnerRecord dora = learner("dora", NOW, "pf--", "--");

        assertThat(ClassroomOverview.of(List.of(dora), NOW).struggling()).isEmpty();
    }
}
