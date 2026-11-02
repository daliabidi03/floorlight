package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

/** Correction des quiz, tirage des évaluations et progression (FOR-07, FOR-08, ADR-023 D8). */
class QuizRulesTest {

    private static StoredQuestion question(String lesson, int position, int answerIndex) {
        return new StoredQuestion(
                new QuestionRef(lesson, position),
                new QuizQuestion("Question " + position + " ?", List.of("a", "b", "c"), answerIndex, "Parce que."));
    }

    private static List<StoredQuestion> fiveQuestions() {
        return IntStream.rangeClosed(1, 5)
                .mapToObj(position -> question("lecon", position, 0))
                .toList();
    }

    @Nested
    class Grading {

        @Test
        void aLessonIsPassedWithFourGoodAnswersOutOfFive() {
            QuizGrading four = QuizGrading.grade(QuizKind.LESSON, fiveQuestions(), List.of(0, 0, 0, 0, 1));
            QuizGrading three = QuizGrading.grade(QuizKind.LESSON, fiveQuestions(), List.of(0, 0, 0, 1, 1));

            assertThat(four.score()).isEqualTo(4);
            assertThat(four.requiredScore()).isEqualTo(4);
            assertThat(four.isPassed()).isTrue();
            assertThat(three.isPassed()).isFalse();
            assertThat(three.answers().get(3).isCorrect()).isFalse();
        }

        @Test
        void anEvaluationOfTenQuestionsIsPassedWithSeven() {
            assertThat(QuizRules.requiredScore(QuizKind.EVALUATION, 10)).isEqualTo(7);
            assertThat(QuizRules.requiredScore(QuizKind.LESSON, 6)).isEqualTo(5);
        }

        @Test
        void oneAnswerPerQuestionAmongItsChoices() {
            assertThatThrownBy(() -> QuizGrading.grade(QuizKind.LESSON, fiveQuestions(), List.of(0, 0)))
                    .hasMessageContaining("Une réponse par question");
            assertThatThrownBy(() -> QuizGrading.grade(QuizKind.LESSON, fiveQuestions(), List.of(0, 0, 0, 0, 3)))
                    .hasMessageContaining("question 5");
        }
    }

    @Nested
    class Draw {

        /** Réserve d'un parcours de 8 leçons, 5 questions chacune. */
        private List<QuestionRef> pool() {
            List<QuestionRef> pool = new ArrayList<>();
            for (int lesson = 1; lesson <= 8; lesson++) {
                for (int position = 1; position <= 5; position++) {
                    pool.add(new QuestionRef("lecon-" + lesson, position));
                }
            }
            return pool;
        }

        @Test
        void tenQuestionsCoverEveryLessonBeforeAnyLessonComesTwice() {
            List<QuestionRef> drawn = EvaluationDraw.draw(pool(), 10, new Random(7));

            assertThat(drawn).hasSize(10).doesNotHaveDuplicates();
            Set<String> firstEight =
                    drawn.subList(0, 8).stream().map(QuestionRef::lessonSlug).collect(Collectors.toSet());
            assertThat(firstEight).hasSize(8);
        }

        @Test
        void theSameSeedGivesTheSameDrawAnotherSeedUsuallyNot() {
            assertThat(EvaluationDraw.draw(pool(), 10, new Random(7)))
                    .isEqualTo(EvaluationDraw.draw(pool(), 10, new Random(7)));
            assertThat(EvaluationDraw.draw(pool(), 10, new Random(7)))
                    .isNotEqualTo(EvaluationDraw.draw(pool(), 10, new Random(8)));
        }

        @Test
        void aSmallPoolGivesAllItsQuestions() {
            List<QuestionRef> small = pool().subList(0, 3);
            assertThat(EvaluationDraw.draw(small, 10, new Random(1))).containsExactlyInAnyOrderElementsOf(small);
        }
    }

    @Nested
    class Progress {

        private final LessonOutline first = new LessonOutline("premiere", "Première", "R.", 6, null);
        private final LessonOutline second = new LessonOutline("seconde", "Seconde", "R.", 7, null);
        private final CourseOutline course =
                new CourseOutline(CourseLevel.BEGINNER, "Débutant", "R.", List.of(first, second));
        private final Instant monday = Instant.parse("2026-11-02T09:00:00Z");

        private QuizAttempt lessonQuiz(String slug, int score, boolean isPassed, Instant at) {
            return new QuizAttempt(
                    java.util.UUID.randomUUID(),
                    java.util.UUID.randomUUID(),
                    QuizKind.LESSON,
                    slug,
                    null,
                    IntStream.rangeClosed(1, 5)
                            .mapToObj(position -> new QuestionRef(slug, position))
                            .toList(),
                    List.of(0, 0, 0, 0, 0),
                    score,
                    isPassed,
                    at,
                    at);
        }

        @Test
        void aLessonIsValidatedByItsQuizAndItsSkillsAreAcquiredAtTheFirstSuccess() {
            List<QuizAttempt> attempts = List.of(
                    lessonQuiz("premiere", 5, true, monday.plusSeconds(600)),
                    lessonQuiz("premiere", 4, true, monday.plusSeconds(300)),
                    lessonQuiz("seconde", 2, false, monday.plusSeconds(900)));

            LearningProgress progress = LearningProgress.of(
                    List.of(course),
                    Map.of("premiere", List.of("Lire un prix"), "seconde", List.of("Passer un ordre")),
                    Map.of("premiere", monday, "seconde", monday.plusSeconds(800)),
                    attempts,
                    List.of(),
                    List.of());

            LearningProgress.CourseProgress beginner = progress.courses().getFirst();
            assertThat(beginner.readCount()).isEqualTo(2);
            assertThat(beginner.passedCount()).isEqualTo(1);
            assertThat(beginner.lessons().get(0).bestScore()).isEqualTo(5);
            assertThat(beginner.lessons().get(1).isPassed()).isFalse();
            assertThat(beginner.evaluation()).isNull();
            assertThat(progress.skills()).singleElement().satisfies(skill -> {
                assertThat(skill.skill()).isEqualTo("Lire un prix");
                assertThat(skill.acquiredAt()).isEqualTo(monday.plusSeconds(300));
            });
            assertThat(progress.activity())
                    .extracting(LearningProgress.ActivityEntry::at)
                    .isSortedAccordingTo(java.util.Comparator.reverseOrder())
                    .hasSize(5);
        }
    }
}
