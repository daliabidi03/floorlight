package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.application.SavedViewService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Vues enregistrées des écrans d'administration (refonte 2, ADR-022 D11) : chacun les siennes,
 * seulement sur un écran qu'il peut consulter, nom unique, nombre limité, effacées avec le compte.
 */
@IntegrationTest
class SavedViewsIntegrationTest {

    private static final String ROUTE = "/api/v1/me/saved-views";
    private static final Map<String, Object> LOCKED_CLIENTS =
            Map.of("filters", Map.of("accountType", "CLIENT", "status", "ACTIVE"), "columns", List.of("displayName"));

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String adminToken;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    private MvcTestResult save(String token, String screen, String name, Object state) {
        return api.post(ROUTE, Map.of("screen", screen, "name", name, "state", state), token);
    }

    @Test
    void aViewIsSavedReadBackAsAnObjectThenDeleted() {
        String name = "Clients actifs " + System.nanoTime();
        MvcTestResult saved = save(adminToken, "ADMIN_USERS", name, LOCKED_CLIENTS);

        assertThat(saved).hasStatus(201);
        String id = api.body(saved).get("id").asString();
        JsonNode views = api.body(api.get(ROUTE + "?screen=ADMIN_USERS", adminToken));
        JsonNode mine = findByName(views, name);
        assertThat(mine.get("state").get("filters").get("accountType").asString())
                .isEqualTo("CLIENT");
        assertThat(mine.get("state").get("columns").get(0).asString()).isEqualTo("displayName");
        // Une vue d'un écran ne paraît pas sur un autre
        assertThat(api.body(api.get(ROUTE + "?screen=ADMIN_AUDIT", adminToken)).toString())
                .doesNotContain(name);

        assertThat(api.delete(ROUTE + "/" + id, adminToken)).hasStatus(204);
        assertThat(api.delete(ROUTE + "/" + id, adminToken)).hasStatus(404);
    }

    @Test
    void aNameIsUniquePerScreenAndAViewHasALimitedSize() {
        String name = "Doublon " + System.nanoTime();
        assertThat(save(adminToken, "ADMIN_AUDIT", name, Map.of())).hasStatus(201);

        assertThat(save(adminToken, "ADMIN_AUDIT", name, Map.of()))
                .hasStatus(409)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("SAVED_VIEW_NAME_TAKEN");
        assertThat(save(adminToken, "ADMIN_USERS", name, Map.of())).hasStatus(201);
        String tooLarge = "x".repeat(SavedViewService.MAX_STATE_BYTES);
        assertThat(save(adminToken, "ADMIN_USERS", "Trop grande " + System.nanoTime(), Map.of("text", tooLarge)))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("SAVED_VIEW_TOO_LARGE");
    }

    @Test
    void eachPersonSeesOnlyTheirViewsAndOnlyOnScreensTheyMayOpen() {
        String name = "Vue de l'administrateur " + System.nanoTime();
        String id = api.body(save(adminToken, "ADMIN_USERS", name, Map.of()))
                .get("id")
                .asString();
        String traderToken = api.login("trader@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();

        assertThat(save(traderToken, "ADMIN_USERS", "Curiosité", Map.of()))
                .hasStatus(403)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("SAVED_VIEW_SCREEN_FORBIDDEN");
        assertThat(api.get(ROUTE + "?screen=ADMIN_USERS", traderToken)).hasStatus(403);
        // La vue d'un autre n'existe pas pour lui
        assertThat(api.delete(ROUTE + "/" + id, traderToken)).hasStatus(404);
    }

    @Test
    void aDeletedAccountTakesItsViewsAway() {
        String email = ApiClient.uniqueEmail("vues");
        api.post(
                "/api/v1/admin/users",
                Map.of("email", email, "displayName", "Admin aux vues", "roles", List.of("ADMIN")),
                adminToken);
        String token = mailer.last("INVITATION", email).orElseThrow().token();
        api.post("/api/v1/auth/invitations/accept", Map.of("token", token, "password", ApiClient.STRONG_PASSWORD));
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        save(session.accessToken(), "ADMIN_AUDIT", "Avant départ", Map.of());

        String userId =
                api.body(api.get("/api/v1/me", session.accessToken())).get("id").asString();
        MvcTestResult exported = api.get("/api/v1/me/export", session.accessToken());
        assertThat(new String(exported.getResponse().getContentAsByteArray(), StandardCharsets.UTF_8))
                .contains("Avant départ");
        assertThat(api.post(
                        "/api/v1/me/deletion", Map.of("password", ApiClient.STRONG_PASSWORD), session.accessToken()))
                .hasStatus(204);

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.saved_views WHERE user_id = CAST(? AS uuid)", Long.class, userId))
                .isZero();
    }

    private static JsonNode findByName(JsonNode views, String name) {
        for (JsonNode view : views) {
            if (view.get("name").asString().equals(name)) {
                return view;
            }
        }
        throw new AssertionError("vue introuvable : " + name);
    }
}
