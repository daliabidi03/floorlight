package tn.esprit.floorlight.learning.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.Lesson;
import tools.jackson.databind.json.JsonMapper;

/** Les exercices pratiques écrits (FOR-03) : valides, uniques, rattachés à des leçons qui existent. */
class ExerciseContentFilesTest {

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @Test
    void everyExerciseIsValidUniqueAndAttachedToAnExistingLesson() {
        List<Exercise> exercises = ExerciseContentMigration.load(jsonMapper);
        Set<String> lessons = AcademyContentFiles.load(jsonMapper).content().lessons().stream()
                .map(Lesson::slug)
                .collect(Collectors.toSet());

        assertThat(exercises).hasSizeGreaterThanOrEqualTo(10);
        assertThat(exercises).extracting(Exercise::code).doesNotHaveDuplicates();
        assertThat(exercises).allSatisfy(exercise -> assertThat(lessons).contains(exercise.lessonSlug()));
    }

    @Test
    void theExampleOfTheSubjectIsThere() {
        // « place un stop-loss à −5 % » (FOR-03)
        assertThat(ExerciseContentMigration.load(jsonMapper))
                .anySatisfy(exercise -> assertThat(exercise.code()).isEqualTo("stop-loss-a-5"));
    }
}
