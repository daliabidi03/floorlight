package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Un devoir de bout en bout (EXT-244) : donné, rendu par un quiz, corrigé seul, puis archivé. */
@IntegrationTest
class HomeworkIntegrationTest {

    private static final String ROUTE = "/api/v1/homework";
    private static final String LESSON = "passer-son-premier-ordre";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccounts;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TestClock clock;

    private ApiClient api;
    private String instructor;
    private String learnerEmail;
    private String learner;

    @BeforeEach
    void openSessions() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        clock.reset();
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        learnerEmail = api.registerVerifiedClient("devoir", "Élève du devoir");
        signIn();
    }

    private void signIn() {
        String email = DemoAccountsService.DEMO_ACCOUNTS.stream()
                .filter(account -> account.role() == Role.INSTRUCTOR)
                .findFirst()
                .orElseThrow()
                .email();
        instructor = api.login(email, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
        learner = api.login(learnerEmail, ApiClient.STRONG_PASSWORD).accessToken();
    }

    @AfterEach
    void restoreTheClock() {
        clock.reset();
    }

    private Map<String, Object> request(List<String> lessons, Instant dueAt) {
        return Map.of(
                "title",
                "Le premier ordre",
                "instructions",
                "Relisez la leçon.",
                "lessonSlugs",
                lessons,
                "dueAt",
                dueAt.toString());
    }

    private String give(Instant dueAt) {
        MvcTestResult given = api.post(ROUTE, request(List.of(LESSON), dueAt), instructor);
        assertThat(given).hasStatus(201);
        return api.body(given).get("id").asString();
    }

    private void passTheQuiz() {
        List<Integer> answers = jdbc.queryForList(
                "SELECT answer_index FROM core.quiz_questions WHERE lesson_slug = ? ORDER BY position",
                Integer.class,
                LESSON);
        assertThat(api.post("/api/v1/lessons/" + LESSON + "/quiz/attempts", Map.of("answers", answers), learner))
                .hasStatus2xxSuccessful();
    }

    private JsonNode mine(String homeworkId) {
        for (JsonNode item : api.body(api.get(ROUTE, learner)).get("homework")) {
            if (item.get("id").asString().equals(homeworkId)) {
                return item;
            }
        }
        throw new AssertionError("Devoir absent : " + homeworkId);
    }

    private JsonNode classGrade(String homeworkId) {
        String results = ROUTE + "/" + homeworkId + "/results?includeTrialAccounts=true";
        for (JsonNode result : api.body(api.get(results, instructor)).get("results")) {
            if (result.get("displayName").asString().equals("Élève du devoir")
                    && !result.get("grade").get("gradeOutOf20").isNull()) {
                return result.get("grade");
            }
        }
        throw new AssertionError("Note absente");
    }

    @Test
    void aHomeworkCorrectsItselfWithTheQuiz() {
        String homeworkId = give(clock.instant().plus(Duration.ofDays(7)));
        assertThat(mine(homeworkId).get("myGrade").get("gradeOutOf20").isNull()).isTrue();

        passTheQuiz();

        assertThat(mine(homeworkId).get("myGrade").get("gradeOutOf20").asString())
                .isEqualTo("20.0");
        assertThat(mine(homeworkId).get("lessons").get(0).get("isPassed").asBoolean())
                .isTrue();
        assertThat(classGrade(homeworkId).get("gradeOutOf20").asString()).isEqualTo("20.0");

        assertThat(api.post(ROUTE + "/" + homeworkId + "/archive", Map.of(), instructor))
                .hasStatus(204);
        assertThat(api.body(api.get(ROUTE, learner)).toString()).doesNotContain(homeworkId);
    }

    @Test
    void aQuizHandedInLateDoesNotCount() {
        String homeworkId = give(clock.instant().plus(Duration.ofDays(1)));
        clock.advance(Duration.ofDays(2));
        signIn();
        passTheQuiz();
        assertThat(mine(homeworkId).get("myGrade").get("submittedCount").asInt())
                .isZero();
    }

    @Test
    void onlyTheInstructorGivesAndReadsTheClass() {
        Instant dueAt = clock.instant().plus(Duration.ofDays(1));
        assertThat(api.post(ROUTE, request(List.of(LESSON), dueAt), learner)).hasStatus(403);
        String homeworkId = give(dueAt);
        assertThat(api.get(ROUTE + "/" + homeworkId + "/results", learner)).hasStatus(403);
        assertThat(api.post(ROUTE, request(List.of("inconnue"), dueAt), instructor))
                .hasStatus(400);
        assertThat(api.post(ROUTE, request(List.of(LESSON), clock.instant().minusSeconds(60)), instructor))
                .hasStatus(400);
    }
}
