package tn.esprit.floorlight.learning.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.learning.api.AcademyContracts.LessonOutlineResponse;
import tn.esprit.floorlight.learning.application.QuizService.DrawnEvaluation;
import tn.esprit.floorlight.learning.domain.ActivityKind;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.GradedAnswer;
import tn.esprit.floorlight.learning.domain.LearningProgress;
import tn.esprit.floorlight.learning.domain.LearningProgress.ActivityEntry;
import tn.esprit.floorlight.learning.domain.LearningProgress.CourseProgress;
import tn.esprit.floorlight.learning.domain.LearningProgress.LessonState;
import tn.esprit.floorlight.learning.domain.QuizGrading;
import tn.esprit.floorlight.learning.domain.QuizKind;
import tn.esprit.floorlight.learning.domain.QuizRules;
import tn.esprit.floorlight.learning.domain.StoredQuestion;

/** Contrats des quiz, des évaluations et de la progression (FOR-07, FOR-08). */
final class QuizContracts {

    /** Au plus une réponse par question d'une évaluation, chacune parmi 5 au plus. */
    private static final int MAX_ANSWERS = QuizRules.EVALUATION_QUESTION_COUNT;

    private static final int MAX_CHOICE_INDEX = 4;

    private QuizContracts() {}

    /** Une question à poser : sans la bonne réponse, qui ne quitte le serveur qu'après la réponse. */
    record QuizQuestionResponse(String lessonSlug, int position, String prompt, List<String> choices) {

        static QuizQuestionResponse of(StoredQuestion question) {
            return new QuizQuestionResponse(
                    question.ref().lessonSlug(),
                    question.ref().position(),
                    question.question().prompt(),
                    question.question().choices());
        }
    }

    record LessonQuizResponse(
            String lessonSlug,

            @Schema(description = "Bonnes réponses à atteindre pour valider la leçon")
            int requiredScore,

            List<QuizQuestionResponse> questions) {

        static LessonQuizResponse of(String lessonSlug, List<StoredQuestion> questions) {
            return new LessonQuizResponse(
                    lessonSlug,
                    QuizRules.requiredScore(QuizKind.LESSON, questions.size()),
                    questions.stream().map(QuizQuestionResponse::of).toList());
        }
    }

    record EvaluationResponse(
            UUID attemptId, CourseLevel level, int requiredScore, List<QuizQuestionResponse> questions) {

        static EvaluationResponse of(DrawnEvaluation evaluation) {
            return new EvaluationResponse(
                    evaluation.attempt().id(),
                    evaluation.attempt().courseLevel(),
                    QuizRules.requiredScore(
                            QuizKind.EVALUATION, evaluation.questions().size()),
                    evaluation.questions().stream()
                            .map(QuizQuestionResponse::of)
                            .toList());
        }
    }

    /** Les réponses choisies, une par question, dans l'ordre des questions (rang de la réponse, à partir de 0). */
    record AnswersRequest(
            @NotNull @Size(min = 1, max = MAX_ANSWERS) List<@NotNull @Min(0) @Max(MAX_CHOICE_INDEX) Integer> answers) {}

    record GradedAnswerResponse(
            String lessonSlug,
            int position,
            String prompt,
            List<String> choices,
            int chosenIndex,
            int answerIndex,
            boolean isCorrect,
            String explanation) {

        static GradedAnswerResponse of(GradedAnswer answer) {
            StoredQuestion question = answer.question();
            return new GradedAnswerResponse(
                    question.ref().lessonSlug(),
                    question.ref().position(),
                    question.question().prompt(),
                    question.question().choices(),
                    answer.chosenIndex(),
                    question.question().answerIndex(),
                    answer.isCorrect(),
                    question.question().explanation());
        }
    }

    record QuizResultResponse(
            QuizKind kind,
            int score,
            int questionCount,
            int requiredScore,
            boolean isPassed,
            List<GradedAnswerResponse> answers) {

        static QuizResultResponse of(QuizGrading grading) {
            return new QuizResultResponse(
                    grading.kind(),
                    grading.score(),
                    grading.questionCount(),
                    grading.requiredScore(),
                    grading.isPassed(),
                    grading.answers().stream().map(GradedAnswerResponse::of).toList());
        }
    }

    record LessonProgressResponse(
            LessonOutlineResponse lesson,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant readAt,

            @Schema(
                    types = {"integer", "null"},
                    description = "Meilleur score au quiz de la leçon")
            Integer bestScore,

            @Schema(
                    types = {"integer", "null"},
                    description = "Questions de la tentative de ce meilleur score (5 au moins)")
            Integer questionCount,

            boolean isPassed) {

        static LessonProgressResponse of(LessonState state) {
            return new LessonProgressResponse(
                    LessonOutlineResponse.of(state.lesson()),
                    state.readAt(),
                    state.bestScore(),
                    state.questionCount(),
                    state.isPassed());
        }
    }

    record EvaluationProgressResponse(int bestScore, int questionCount, boolean isPassed) {}

    record CourseProgressResponse(
            CourseLevel level,
            String title,
            int lessonCount,
            long readCount,
            long passedCount,
            List<LessonProgressResponse> lessons,

            @Schema(
                    types = {"object", "null"},
                    description = "Meilleure évaluation finale, ou null")
            EvaluationProgressResponse evaluation,

            @Schema(description = "Exercices pratiques des leçons du parcours (FOR-03)")
            long exerciseCount,

            long exercisesPassed) {

        static CourseProgressResponse of(CourseProgress progress) {
            return new CourseProgressResponse(
                    progress.course().level(),
                    progress.course().title(),
                    progress.lessons().size(),
                    progress.readCount(),
                    progress.passedCount(),
                    progress.lessons().stream().map(LessonProgressResponse::of).toList(),
                    progress.evaluation() == null
                            ? null
                            : new EvaluationProgressResponse(
                                    progress.evaluation().bestScore(),
                                    progress.evaluation().questionCount(),
                                    progress.evaluation().isPassed()),
                    progress.exerciseCount(),
                    progress.exercisesPassed());
        }
    }

    record AcquiredSkillResponse(String skill, LessonOutlineResponse lesson, Instant acquiredAt) {}

    record ActivityResponse(
            ActivityKind kind,
            @Schema(types = {"object", "null"}) LessonOutlineResponse lesson,

            @Schema(
                    types = {"string", "null"},
                    allowableValues = {"BEGINNER", "INTERMEDIATE", "ADVANCED"})
            CourseLevel courseLevel,

            @Schema(types = {"string", "null"}) String courseTitle,

            @Schema(
                    types = {"string", "null"},
                    description = "Titre de l'exercice réussi")
            String exerciseTitle,

            @Schema(types = {"integer", "null"}) Integer score,
            @Schema(types = {"integer", "null"}) Integer questionCount,
            @Schema(types = {"boolean", "null"}) Boolean isPassed,
            Instant at) {

        static ActivityResponse of(ActivityEntry entry) {
            return new ActivityResponse(
                    entry.kind(),
                    entry.lesson() == null ? null : LessonOutlineResponse.of(entry.lesson()),
                    entry.course() == null ? null : entry.course().level(),
                    entry.course() == null ? null : entry.course().title(),
                    entry.exerciseTitle(),
                    entry.score(),
                    entry.questionCount(),
                    entry.isPassed(),
                    entry.at());
        }
    }

    record LearningProgressResponse(
            List<CourseProgressResponse> courses,
            List<AcquiredSkillResponse> skills,

            @Schema(description = "Les dernières actions, la plus récente d'abord")
            List<ActivityResponse> activity) {

        static LearningProgressResponse of(LearningProgress progress) {
            return new LearningProgressResponse(
                    progress.courses().stream().map(CourseProgressResponse::of).toList(),
                    progress.skills().stream()
                            .map(skill -> new AcquiredSkillResponse(
                                    skill.skill(), LessonOutlineResponse.of(skill.lesson()), skill.acquiredAt()))
                            .toList(),
                    progress.activity().stream().map(ActivityResponse::of).toList());
        }
    }
}
