package tn.esprit.floorlight.identity.api;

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
 * Chaque rôle, ni plus ni moins (EXT-123, ADR-086) : jouer la Salle des jeux est à l'apprenant, le
 * formateur suit l'Arène sans concourir, l'analyste n'a pas d'Arène. Avec les comptes de
 * démonstration, donc avec les permissions que la base donne vraiment à chaque rôle (V90).
 */
@IntegrationTest
class RoleBoundariesIntegrationTest {

    private static final String LEADERBOARD = "/api/v1/arena/game-room/leaderboard";
    private static final String GUIDE = "/api/v1/arena/guide";
    private static final String CHALLENGES = "/api/v1/me/challenges";
    private static final String COMPETITIONS = "/api/v1/competitions";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private Map<String, String> tokens;

    @BeforeEach
    void signInEveryRole() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        tokens = Map.of(
                "TRADER", login("trader@floorlight.test"),
                "INSTRUCTOR", login("instructeur@floorlight.test"),
                "ANALYST", login("analyste@floorlight.test"),
                "ADMIN", login("admin@floorlight.test"));
    }

    private String login(String email) {
        return api.login(email, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
    }

    private String permissionsOf(String role) {
        JsonNode me = api.body(api.get("/api/v1/me", tokens.get(role)));
        return me.get("permissions").toString();
    }

    @Test
    void onlyTheLearnerAndTheAdministrationPlayTheGameRoom() {
        assertThat(permissionsOf("TRADER")).contains("game_room:play", "arena:compete");
        assertThat(permissionsOf("ADMIN")).contains("game_room:play");
        assertThat(permissionsOf("INSTRUCTOR")).doesNotContain("game_room:play", "arena:compete");
        assertThat(permissionsOf("ANALYST")).doesNotContain("game_room:play", "arena:compete");
    }

    @Test
    void everyRoleReadsPublishedStressTestsButOnlyTheAnalystRunsThem() {
        // EXT-138 (V91) : lire un stress test publié, pour tous ; le lancer, pour l'analyste
        for (String role : new String[] {"TRADER", "INSTRUCTOR", "ANALYST", "ADMIN"}) {
            assertThat(permissionsOf(role)).contains("stress_results:read");
        }
        assertThat(permissionsOf("TRADER")).doesNotContain("stress_test:run");
        assertThat(permissionsOf("INSTRUCTOR")).doesNotContain("stress_test:run");
    }

    @Test
    void theAnalystStructuresTheAdministrationValidatesAndEveryoneReads() {
        // EXT-145, EXT-146 (V93) : construire, pour l'analyste ; valider, pour l'administration
        for (String role : new String[] {"TRADER", "INSTRUCTOR", "ANALYST", "ADMIN"}) {
            assertThat(permissionsOf(role)).contains("structuring:read");
        }
        assertThat(permissionsOf("ANALYST"))
                .contains("structuring:manage")
                .doesNotContain("diversification_policy:approve");
        assertThat(permissionsOf("ADMIN")).contains("structuring:manage", "diversification_policy:approve");
        assertThat(permissionsOf("TRADER")).doesNotContain("structuring:manage", "diversification_policy:approve");
        assertThat(permissionsOf("INSTRUCTOR")).doesNotContain("structuring:manage", "diversification_policy:approve");
    }

    @Test
    void theInstructorFollowsTheArenaWithoutCompeting() {
        String instructor = tokens.get("INSTRUCTOR");

        assertThat(api.get(LEADERBOARD, instructor)).hasStatusOk();
        assertThat(api.get(GUIDE, instructor)).hasStatusOk();
        assertThat(api.get(COMPETITIONS, instructor)).hasStatusOk();
        assertThat(api.get(CHALLENGES, instructor)).hasStatus(403);
    }

    @Test
    void theAnalystHasNoArena() {
        String analyst = tokens.get("ANALYST");

        for (String route : new String[] {LEADERBOARD, GUIDE, CHALLENGES, COMPETITIONS}) {
            assertThat(api.get(route, analyst)).as(route).hasStatus(403);
        }
    }

    @Test
    void theLearnerKeepsHisWholeArena() {
        String trader = tokens.get("TRADER");

        for (String route : new String[] {LEADERBOARD, GUIDE, CHALLENGES, COMPETITIONS}) {
            assertThat(api.get(route, trader)).as(route).hasStatusOk();
        }
    }

    @Test
    void eachAccountReadsItsOwnRightsInPlainFrench() {
        JsonNode trader = api.body(api.get("/api/v1/me/permissions", tokens.get("TRADER")));
        JsonNode instructor = api.body(api.get("/api/v1/me/permissions", tokens.get("INSTRUCTOR")));

        assertThat(trader.toString())
                .contains("\"code\":\"game_room:play\"", "Jouer les niveaux de la Salle des jeux")
                .doesNotContain("user:manage");
        assertThat(instructor.toString())
                .contains("learner_progress:read", "Consulter la progression des apprenants")
                .doesNotContain("order:place", "game_room:play");
        // Huit permissions de V90, plus la lecture des stress tests publiés (V91, EXT-138) et de la
        // structuration publiée (V93, EXT-145)
        assertThat(trader.size()).isEqualTo(10);
        assertThat(mockMvc.get().uri("/api/v1/me/permissions").exchange()).hasStatus(401);
    }
}
