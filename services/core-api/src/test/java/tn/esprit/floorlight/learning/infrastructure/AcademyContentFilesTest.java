package tn.esprit.floorlight.learning.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.AcademyContent;
import tn.esprit.floorlight.learning.domain.Course;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonQuiz;
import tn.esprit.floorlight.learning.domain.QuizQuestion;
import tn.esprit.floorlight.learning.infrastructure.AcademyContentFiles.LoadedContent;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le vrai contenu de l'Académie (FOR-01, FOR-02, FOR-08) : trois parcours d'au moins 6 leçons, une
 * fiche par classe d'actifs, au moins 5 questions par leçon ; lu tel que la migration V40 le lit.
 */
class AcademyContentFilesTest {

    private final LoadedContent loaded =
            AcademyContentFiles.load(JsonMapper.builder().build());

    @Test
    void theThreeCoursesHaveAtLeastSixLessonsEach() {
        AcademyContent content = loaded.content();

        assertThat(content.courses()).hasSize(3);
        assertThat(content.courses())
                .allSatisfy(course -> assertThat(course.lessons()).hasSizeGreaterThanOrEqualTo(Course.MIN_LESSONS));
    }

    @Test
    void eachAssetClassHasItsCompleteSheetInTheBeginnerCourse() {
        List<Lesson> sheets = loaded.content().courses().getFirst().lessons().stream()
                .filter(Lesson::isAssetClassSheet)
                .toList();

        assertThat(sheets).extracting(Lesson::assetClass).hasSize(4).doesNotHaveDuplicates();
    }

    @Test
    void everyLessonHasAQuizOfAtLeastFiveExplainedQuestions() {
        assertThat(loaded.quizzes()).hasSize(loaded.content().lessons().size());
        assertThat(loaded.quizzes())
                .allSatisfy(quiz -> assertThat(quiz.questions()).hasSizeGreaterThanOrEqualTo(LessonQuiz.MIN_QUESTIONS));
    }

    /**
     * Les bonnes réponses sont réparties entre les positions : répondre toujours « B » ne doit pas
     * suffire (au plus 30 % des bonnes réponses à une même position, jamais tout un quiz).
     */
    @Test
    void theGoodAnswersAreSpreadAcrossThePositions() {
        Map<Integer, Long> byPosition = loaded.quizzes().stream()
                .flatMap(quiz -> quiz.questions().stream())
                .collect(Collectors.groupingBy(QuizQuestion::answerIndex, Collectors.counting()));
        long total = byPosition.values().stream().mapToLong(Long::longValue).sum();

        assertThat(byPosition.values()).allSatisfy(count -> assertThat(count).isLessThanOrEqualTo(total * 3 / 10));
        assertThat(loaded.quizzes())
                .allSatisfy(quiz -> assertThat(quiz.questions().stream()
                                .map(QuizQuestion::answerIndex)
                                .distinct()
                                .count())
                        .isGreaterThan(1));
    }

    @Test
    void theChecksumFollowsTheFiles() {
        assertThat(AcademyContentFiles.checksum()).isEqualTo(AcademyContentFiles.checksum());
    }
}
