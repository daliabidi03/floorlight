package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * L'éditeur des contenus pédagogiques sur une vraie base (ADM-03, ADR-027) : le formateur écrit une
 * leçon en brouillon, lui donne son quiz, la publie, la modifie et l'archive ; l'élève ne voit que
 * la leçon publiée ; le formateur suit ensuite l'élève (D5). La leçon du test est archivée à la fin.
 */
@IntegrationTest
class LearningContentIntegrationTest {

    private static final String ROUTE = "/api/v1/admin/learning-content";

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

    private ApiClient api;
    private String instructor;
    private String learner;
    private String learnerName;

    @BeforeEach
    void openSessions() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String instructorEmail = DemoAccountsService.DEMO_ACCOUNTS.stream()
                .filter(account -> account.role() == Role.INSTRUCTOR)
                .findFirst()
                .orElseThrow()
                .email();
        instructor = api.login(instructorEmail, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
        learnerName = "Élève " + UUID.randomUUID().toString().substring(0, 6);
        learner = api.login(api.registerVerifiedClient("contenus", learnerName), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private static Map<String, Object> lessonFields(String title) {
        Map<String, Object> diagram = new HashMap<>();
        diagram.put("type", "BID_ASK_SPREAD");
        diagram.put("caption", "La fourchette d'un titre très échangé");
        diagram.put("parameters", Map.of("bid", "99.50", "ask", "100.50", "quantity", "10"));
        diagram.put("series", List.of());
        Map<String, Object> fields = new HashMap<>();
        fields.put("title", title);
        fields.put("summary", "Lire la fourchette avant d'envoyer un ordre au marché.");
        fields.put("durationMinutes", 6);
        fields.put("skills", List.of("Lire la fourchette d'achat et de vente"));
        fields.put("glossaryCodes", List.of("call-option"));
        fields.put(
                "sections",
                List.of(Map.of(
                        "heading",
                        "Ce qu'il faut savoir",
                        "blocks",
                        List.of(
                                Map.of("kind", "PARAGRAPH", "text", "Le prix d'achat est toujours au-dessus."),
                                Map.of("kind", "KEY_POINT", "text", "Un ordre au marché paie la fourchette.")))));
        fields.put("diagram", diagram);
        fields.put("simulatorLink", Map.of("label", "Ouvrir le ticket", "path", "/trade?symbol=KO"));
        return fields;
    }

    private static Map<String, Object> question(int number) {
        return Map.of(
                "prompt",
                "Question " + number + " : qui paie la fourchette ?",
                "choices",
                List.of("Celui qui attend", "Celui qui est pressé", "Personne"),
                "answerIndex",
                1,
                "explanation",
                "L'ordre au marché achète au prix demandé : il paie la fourchette.");
    }

    private List<String> advancedSlugs(String token) {
        List<String> slugs = new ArrayList<>();
        api.body(api.get("/api/v1/courses", token)).get("courses").forEach(course -> {
            if (course.get("level").asString().equals("ADVANCED")) {
                course.get("lessons")
                        .forEach(lesson -> slugs.add(lesson.get("slug").asString()));
            }
        });
        return slugs;
    }

    @Test
    void anInstructorWritesPublishesEditsAndArchivesALesson() {
        String title =
                "La fourchette, en séance " + UUID.randomUUID().toString().substring(0, 6);
        MvcTestResult created =
                api.post(ROUTE + "/lessons", Map.of("level", "ADVANCED", "lesson", lessonFields(title)), instructor);
        assertThat(created).hasStatus(201);
        JsonNode draft = api.body(created);
        String slug = draft.get("slug").asString();
        try {
            assertThat(slug).startsWith("la-fourchette-en-seance-");
            assertThat(draft.get("status").asString()).isEqualTo("DRAFT");
            assertThat(draft.get("version").asInt()).isEqualTo(1);

            // Un brouillon : invisible de l'élève, et pas publiable sans quiz de 5 questions
            assertThat(advancedSlugs(learner)).doesNotContain(slug);
            assertThat(api.get("/api/v1/lessons/" + slug, learner)).hasStatus(404);
            MvcTestResult tooShort = api.post(ROUTE + "/lessons/" + slug + "/publish", Map.of(), instructor);
            assertThat(tooShort).hasStatus(400);
            assertThat(api.body(tooShort).get("detail").asString()).contains("celle-ci en a 0");
            for (int number = 1; number <= 5; number++) {
                assertThat(api.post(ROUTE + "/lessons/" + slug + "/questions", question(number), instructor))
                        .hasStatus(201);
            }
            JsonNode published = api.body(api.post(ROUTE + "/lessons/" + slug + "/publish", Map.of(), instructor));
            assertThat(published.get("status").asString()).isEqualTo("PUBLISHED");

            // Publiée : l'élève la voit, en dernier, au bon rang ; son quiz a 5 questions
            List<String> visible = advancedSlugs(learner);
            assertThat(visible.getLast()).isEqualTo(slug);
            JsonNode seen = api.body(api.get("/api/v1/lessons/" + slug, learner));
            assertThat(seen.get("position").asInt()).isEqualTo(visible.size());
            assertThat(seen.get("lessonCount").asInt()).isEqualTo(visible.size());
            assertThat(api.body(api.get("/api/v1/lessons/" + slug + "/quiz", learner))
                            .get("questions"))
                    .hasSize(5);
            assertThat(api.post("/api/v1/lessons/" + slug + "/read", Map.of(), learner))
                    .hasStatus(204);

            // Modifier : avec la version lue ; une version dépassée est refusée (409)
            Map<String, Object> edited = lessonFields(title + " (revue)");
            assertThat(api.put(ROUTE + "/lessons/" + slug, Map.of("version", 1, "lesson", edited), instructor))
                    .hasStatus(200);
            assertThat(api.put(ROUTE + "/lessons/" + slug, Map.of("version", 1, "lesson", edited), instructor))
                    .hasStatus(409);
            // Un contenu refusé par le domaine est expliqué (400), comme le contenu livré
            Map<String, Object> noSkill = lessonFields(title);
            noSkill.put("skills", List.of());
            MvcTestResult refused =
                    api.put(ROUTE + "/lessons/" + slug, Map.of("version", 2, "lesson", noSkill), instructor);
            assertThat(refused).hasStatus(400);
            assertThat(api.body(refused).get("detail").asString()).contains("compétences : au moins un attendu");

            // Une question modifiée est une nouvelle question ; l'ancienne reste dans l'historique
            JsonNode replaced = api.body(api.put(ROUTE + "/lessons/" + slug + "/questions/1", question(9), instructor));
            JsonNode questions = replaced.get("questions");
            assertThat(questions).hasSize(6);
            assertThat(questions.get(0).get("archivedAt").isNull()).isFalse();
            assertThat(questions.get(5).get("position").asInt()).isEqualTo(6);
            assertThat(questions.get(5).get("prompt").asString()).startsWith("Question 9");
            // Le quiz publié garde 5 questions actives : en retirer une est refusé
            assertThat(api.post(ROUTE + "/lessons/" + slug + "/questions/2/archive", Map.of(), instructor))
                    .hasStatus(400);

            // Un exercice : une vérification du catalogue, des seuils bornés
            Map<String, Object> exercise = new HashMap<>();
            exercise.put("title", "Un stop-loss à 5 %");
            exercise.put("instructions", "Posez un stop-loss à environ 5 % sous votre prix d'achat.");
            exercise.put("check", "STOP_LOSS_BETWEEN");
            exercise.put("parameters", Map.of("minPercent", "4", "maxPercent", "6"));
            exercise.put("simulatorLink", Map.of("label", "Ouvrir mes portefeuilles", "path", "/portfolios"));
            JsonNode withExercise = api.body(api.post(ROUTE + "/lessons/" + slug + "/exercises", exercise, instructor));
            String code = withExercise.get("exercises").get(0).get("code").asString();
            assertThat(api.get("/api/v1/lessons/" + slug + "/exercises", learner))
                    .hasStatus(200);
            exercise.put("parameters", Map.of("minPercent", "6", "maxPercent", "4"));
            assertThat(api.put(ROUTE + "/exercises/" + code, exercise, instructor))
                    .hasStatus(400);
            assertThat(api.post(ROUTE + "/exercises/" + code + "/archive", Map.of(), instructor))
                    .hasStatus(200);
            assertThat(api.body(api.get("/api/v1/lessons/" + slug + "/exercises", learner)))
                    .isEmpty();
            assertThat(api.post(ROUTE + "/exercises/" + code + "/restore", Map.of(), instructor))
                    .hasStatus(200);

            // Ordre : monter puis redescendre ; la dernière leçon ne descend pas plus bas
            assertThat(api.post(ROUTE + "/lessons/" + slug + "/move", Map.of("direction", "DOWN"), instructor))
                    .hasStatus(400);
            assertThat(api.post(ROUTE + "/lessons/" + slug + "/move", Map.of("direction", "UP"), instructor))
                    .hasStatus(200);
            assertThat(advancedSlugs(learner).get(visible.size() - 2)).isEqualTo(slug);
            assertThat(api.post(ROUTE + "/lessons/" + slug + "/move", Map.of("direction", "DOWN"), instructor))
                    .hasStatus(200);
            assertThat(advancedSlugs(learner).getLast()).isEqualTo(slug);

            // Suivi des apprenants : le formateur voit l'élève sous son pseudonyme, et sa progression
            JsonNode learners =
                    api.body(api.get("/api/v1/learners", instructor)).get("learners");
            JsonNode followed = StreamSupport.stream(learners.spliterator(), false)
                    .filter(candidate -> candidate.get("displayName").asString().equals(learnerName))
                    .findFirst()
                    .orElseThrow(() -> new AssertionError("élève absent du suivi : " + learnerName));
            assertThat(followed.get("lessonsRead").asInt()).isEqualTo(1);
            assertThat(followed.has("email")).isFalse();
            String learnerId = followed.get("userId").asString();
            assertThat(api.get("/api/v1/learners/" + learnerId + "/learning-progress", instructor))
                    .hasStatus(200);
            assertThat(api.get("/api/v1/learners/" + UUID.randomUUID() + "/learning-progress", instructor))
                    .hasStatus(404);

            // Chaque geste est au journal d'audit
            assertThat(jdbc.queryForObject(
                            "SELECT count(*) FROM core.audit_logs WHERE target_id = ? AND action IN ('LESSON_CREATED',"
                                    + " 'LESSON_PUBLISHED', 'LESSON_UPDATED', 'QUIZ_QUESTION_ADDED',"
                                    + " 'QUIZ_QUESTION_REPLACED', 'LESSON_MOVED')",
                            Integer.class,
                            slug))
                    .isEqualTo(1 + 1 + 1 + 5 + 1 + 2);
        } finally {
            // Archivée : retirée des élèves ; les autres tests retrouvent l'Académie livrée
            assertThat(api.post(ROUTE + "/lessons/" + slug + "/archive", Map.of(), instructor))
                    .hasStatus(200);
        }
        assertThat(advancedSlugs(learner)).doesNotContain(slug);
        assertThat(api.get("/api/v1/lessons/" + slug, learner)).hasStatus(404);
    }

    @Test
    void onlyInstructorsAndAdministratorsManageContentsAndFollowLearners() {
        assertThat(api.get(ROUTE + "/lessons", learner)).hasStatus(403);
        assertThat(api.post(
                        ROUTE + "/lessons", Map.of("level", "ADVANCED", "lesson", lessonFields("Refusée")), learner))
                .hasStatus(403);
        assertThat(api.get("/api/v1/learners", learner)).hasStatus(403);
        JsonNode catalogue = api.body(api.get(ROUTE + "/catalogue", instructor));
        assertThat(catalogue.get("minQuizQuestions").asInt()).isEqualTo(5);
        assertThat(catalogue.get("courses")).hasSize(3);
        assertThat(catalogue.get("simulatorScreens").toString()).contains("/trade");
        assertThat(api.body(api.get(ROUTE + "/lessons", instructor))
                        .get("lessons")
                        .size())
                .isGreaterThanOrEqualTo(22);
    }
}
