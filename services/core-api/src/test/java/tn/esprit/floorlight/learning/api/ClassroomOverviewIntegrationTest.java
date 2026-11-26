package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * La classe en un coup d'œil, pour le tableau de bord du formateur (EXT-126) : lue par qui suit les
 * apprenants (formateur, administration), refusée aux autres rôles, jamais sans jeton.
 */
@IntegrationTest
class ClassroomOverviewIntegrationTest {

    private static final String ROUTE = "/api/v1/learners/overview";
    private static final String FIRST_LESSON = "la-salle-de-marche";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;

    @BeforeEach
    void setUp() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
    }

    private String login(String email) {
        return api.login(email, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
    }

    @Test
    void theInstructorSeesTheClassroomAndALearnerWhoJustReadIsActive() {
        // Mesuré avant l'arrivée de l'élève : depuis EXT-242, sa connexion compte déjà comme une
        // activité (une seule définition de « actif », celle des statistiques)
        String instructor = login("instructeur@floorlight.test");
        JsonNode before = api.body(api.get(ROUTE, instructor));
        String learner = api.login(
                        api.registerVerifiedClient("classe", "Élève de la classe"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.post("/api/v1/lessons/" + FIRST_LESSON + "/read", Map.of(), learner))
                .hasStatus(204);
        JsonNode overview = api.body(api.get(ROUTE, instructor));

        assertThat(overview.get("activeWindowDays").asInt()).isEqualTo(7);
        assertThat(overview.get("strugglingFailedQuizzes").asInt()).isEqualTo(2);
        assertThat(overview.get("learnerCount").asInt())
                .isEqualTo(before.get("learnerCount").asInt() + 1);
        assertThat(overview.get("activeLearnerCount").asInt())
                .isEqualTo(before.get("activeLearnerCount").asInt() + 1);
        assertThat(overview.get("courses")).hasSize(3);
        JsonNode beginner = overview.get("courses").get(0);
        assertThat(beginner.get("level").asString()).isEqualTo("BEGINNER");
        // Une classe encore vide (les comptes d'essai n'en font plus partie) n'a aucun parcours listé
        int startedBefore = before.get("courses").isEmpty()
                ? 0
                : before.get("courses").get(0).get("startedCount").asInt();
        assertThat(beginner.get("startedCount").asInt()).isEqualTo(startedBefore + 1);
        assertThat(overview.toString()).doesNotContain("@");
    }

    @Test
    void demonstrationAndTrialAccountsAreLeftOutUnlessAsked() {
        // EXT-242 : une seule population, celle des statistiques ; le filtre de l'écran les ajoute
        String instructor = login("instructeur@floorlight.test");

        String realOnly = api.body(api.get("/api/v1/learners", instructor)).toString();
        String withTrials = api.body(api.get("/api/v1/learners?includeTrialAccounts=true", instructor))
                .toString();

        assertThat(realOnly).doesNotContain("Trader (démo)");
        assertThat(withTrials).contains("Trader (démo)");
    }

    @Test
    void onlyThoseWhoFollowLearnersReadIt() {
        assertThat(api.get(ROUTE, login("admin@floorlight.test"))).hasStatusOk();
        assertThat(api.get(ROUTE, login("trader@floorlight.test"))).hasStatus(403);
        assertThat(api.get(ROUTE, login("analyste@floorlight.test"))).hasStatus(403);
        assertThat(mockMvc.get().uri(ROUTE).exchange()).hasStatus(401);
    }
}
