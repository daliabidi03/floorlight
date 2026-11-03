package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.UnsupportedEncodingException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.learning.LearnerMilestones;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Quiz, évaluations et progression sur une vraie base (FOR-07, FOR-08, ADR-023 D8) : la correction
 * est faite par le serveur, les bonnes réponses ne sortent qu'après la réponse, chaque élève ne voit
 * que ses propres résultats.
 */
@IntegrationTest
class QuizIntegrationTest {

    private static final String LESSON = "passer-son-premier-ordre";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private LearnerMilestones milestones;

    private ApiClient api;
    private String learner;

    @BeforeEach
    void openALearnerSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        learner = sessionOf(api.registerVerifiedClient("quiz", "Élève des quiz"));
    }

    private String sessionOf(String email) {
        return api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
    }

    /** Les bonnes réponses du quiz d'une leçon, lues en base comme le serveur les lit. */
    private List<Integer> goodAnswers(String lesson) {
        return jdbcTemplate.queryForList(
                "SELECT answer_index FROM core.quiz_questions WHERE lesson_slug = ? ORDER BY position",
                Integer.class,
                lesson);
    }

    private MvcTestResult answer(String uri, List<Integer> answers, String token) {
        return api.post(uri, Map.of("answers", answers), token);
    }

    @Test
    void everyLessonHasAQuizOfAtLeastFiveQuestions() {
        Integer lessonsWithoutAFullQuiz = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.lessons l WHERE (SELECT count(*) FROM core.quiz_questions q"
                        + " WHERE q.lesson_slug = l.slug) < 5",
                Integer.class);

        assertThat(lessonsWithoutAFullQuiz).isZero();
    }

    @Test
    void theQuizIsAskedWithoutItsAnswers() throws UnsupportedEncodingException {
        MvcTestResult result = api.get("/api/v1/lessons/" + LESSON + "/quiz", learner);

        assertThat(result).hasStatusOk();
        JsonNode quiz = api.body(result);
        assertThat(quiz.get("requiredScore").asInt()).isEqualTo(4);
        assertThat(quiz.get("questions").size()).isEqualTo(5);
        String body = result.getResponse().getContentAsString();
        assertThat(body).doesNotContain("answerIndex").doesNotContain("explanation");
    }

    @Test
    void aSubmittedQuizIsGradedWithEachExplanation() {
        List<Integer> answers = new ArrayList<>(goodAnswers(LESSON));
        answers.set(4, (answers.get(4) + 1) % 3);

        MvcTestResult result = answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", answers, learner);

        assertThat(result).hasStatus(201);
        JsonNode graded = api.body(result);
        assertThat(graded.get("score").asInt()).isEqualTo(4);
        assertThat(graded.get("isPassed").asBoolean()).isTrue();
        JsonNode wrong = graded.get("answers").get(4);
        assertThat(wrong.get("isCorrect").asBoolean()).isFalse();
        assertThat(wrong.get("explanation").asString()).isNotBlank();
        assertThat(wrong.get("answerIndex").asInt())
                .isEqualTo(goodAnswers(LESSON).get(4));
    }

    @Test
    void aQuizWithAMissingAnswerIsRefused() {
        MvcTestResult result = answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", List.of(0, 1), learner);

        assertThat(result).hasStatus(400);
        assertThat(api.body(result).get("code").asString()).isEqualTo("INVALID_ANSWERS");
    }

    @Test
    void theArenaCountsEachPassedQuizAndEvaluationOnce() {
        answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", goodAnswers(LESSON), learner);
        answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", goodAnswers(LESSON), learner);
        answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", List.of(9, 9, 9, 9, 9), learner);
        JsonNode evaluation = api.body(api.post("/api/v1/courses/BEGINNER/evaluations", Map.of(), learner));
        List<Integer> answers = new ArrayList<>();
        evaluation
                .get("questions")
                .forEach(question -> answers.add(jdbcTemplate.queryForObject(
                        "SELECT answer_index FROM core.quiz_questions WHERE lesson_slug = ? AND position = ?",
                        Integer.class,
                        question.get("lessonSlug").asString(),
                        question.get("position").asInt())));
        answer("/api/v1/evaluations/" + evaluation.get("attemptId").asString() + "/answers", answers, learner);
        UUID userId = UUID.fromString(
                api.body(api.get("/api/v1/me", learner)).get("id").asString());

        LearnerMilestones.Milestones reached = milestones.of(userId);

        // Le même quiz réussi deux fois compte une fois (ADR-026 D5)
        assertThat(reached.lessonQuizzesPassed()).hasSize(1);
        assertThat(reached.evaluationsPassed()).hasSize(1);
        assertThat(reached.lessonsRead()).isEmpty();
    }

    @Test
    void anEvaluationCoversTheWholeCourseAndIsGradedOnlyOnce() {
        MvcTestResult started = api.post("/api/v1/courses/BEGINNER/evaluations", Map.of(), learner);
        assertThat(started).hasStatus(201);
        JsonNode evaluation = api.body(started);
        assertThat(evaluation.get("requiredScore").asInt()).isEqualTo(7);
        JsonNode questions = evaluation.get("questions");
        assertThat(questions.size()).isEqualTo(10);
        Set<String> lessons = new HashSet<>();
        questions.forEach(question -> lessons.add(question.get("lessonSlug").asString()));
        assertThat(lessons).hasSize(8);

        String attempt = evaluation.get("attemptId").asString();
        List<Integer> answers = new ArrayList<>();
        questions.forEach(question -> answers.add(jdbcTemplate.queryForObject(
                "SELECT answer_index FROM core.quiz_questions WHERE lesson_slug = ? AND position = ?",
                Integer.class,
                question.get("lessonSlug").asString(),
                question.get("position").asInt())));
        MvcTestResult graded = answer("/api/v1/evaluations/" + attempt + "/answers", answers, learner);
        assertThat(graded).hasStatusOk();
        assertThat(api.body(graded).get("score").asInt()).isEqualTo(10);

        MvcTestResult again = answer("/api/v1/evaluations/" + attempt + "/answers", answers, learner);
        assertThat(again).hasStatus(409);
        assertThat(api.body(again).get("code").asString()).isEqualTo("EVALUATION_ALREADY_SUBMITTED");
    }

    @Test
    void anotherLearnerCannotAnswerSomeoneElsesEvaluation() {
        String attempt = api.body(api.post("/api/v1/courses/ADVANCED/evaluations", Map.of(), learner))
                .get("attemptId")
                .asString();
        String other = sessionOf(api.registerVerifiedClient("quiz-autre", "Autre élève"));

        MvcTestResult result =
                answer("/api/v1/evaluations/" + attempt + "/answers", List.of(0, 0, 0, 0, 0, 0, 0, 0, 0, 0), other);

        assertThat(result).hasStatus(404);
    }

    @Test
    void theProgressShowsReadLessonsScoresSkillsAndActivity() {
        assertThat(api.post("/api/v1/lessons/" + LESSON + "/read", Map.of(), learner))
                .hasStatus(204);
        assertThat(api.post("/api/v1/lessons/" + LESSON + "/read", Map.of(), learner))
                .hasStatus(204);
        answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", goodAnswers(LESSON), learner);

        JsonNode progress = api.body(api.get("/api/v1/me/learning-progress", learner));

        JsonNode beginner = progress.get("courses").get(0);
        assertThat(beginner.get("readCount").asInt()).isEqualTo(1);
        assertThat(beginner.get("passedCount").asInt()).isEqualTo(1);
        assertThat(beginner.get("evaluation").isNull()).isTrue();
        List<String> skills = new ArrayList<>();
        progress.get("skills").forEach(skill -> skills.add(skill.get("skill").asString()));
        assertThat(skills).contains("Choisir entre un ordre au marché et un ordre à cours limité");
        List<String> activity = new ArrayList<>();
        progress.get("activity").forEach(entry -> activity.add(entry.get("kind").asString()));
        assertThat(activity).containsExactly("LESSON_QUIZ", "LESSON_READ");
    }

    @Test
    void readingAnUnknownLessonIsANotFoundProblem() {
        assertThat(api.post("/api/v1/lessons/lecon-inconnue/read", Map.of(), learner))
                .hasStatus(404);
    }

    @Test
    void theAcademyAppearsInThePersonalDataExport() {
        api.post("/api/v1/lessons/" + LESSON + "/read", Map.of(), learner);
        answer("/api/v1/lessons/" + LESSON + "/quiz/attempts", goodAnswers(LESSON), learner);

        JsonNode academy = api.body(api.get("/api/v1/me/export", learner)).get("academie");

        assertThat(academy.get("lessonsRead").get(0).get("lesson").asString()).isEqualTo(LESSON);
        assertThat(academy.get("quizAttempts").get(0).get("score").asInt()).isEqualTo(5);
    }
}
