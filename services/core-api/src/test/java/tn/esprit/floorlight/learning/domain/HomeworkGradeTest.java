package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.HomeworkGrade.BestQuiz;

/** L'exemple à la main de F-EXT-19. */
class HomeworkGradeTest {

    @Test
    void theGradeIsTheMeanOfTheBestQuizzesAndAMissingOneCountsZero() {
        HomeworkGrade grade = HomeworkGrade.of(
                List.of("a", "b", "c"), Map.of("a", new BestQuiz(5, 5, true), "b", new BestQuiz(3, 5, false)));
        // (20 + 12 + 0) / 3 = 10,67
        assertThat(grade.gradeOutOf20()).isEqualByComparingTo("10.7");
        assertThat(grade.submittedCount()).isEqualTo(2);
        assertThat(grade.passedCount()).isEqualTo(1);
    }

    @Test
    void nothingHandedInIsNotAZero() {
        assertThat(HomeworkGrade.of(List.of("a"), Map.of())).isEqualTo(HomeworkGrade.NOT_STARTED);
        assertThat(HomeworkGrade.NOT_STARTED.gradeOutOf20()).isNull();
    }
}
