package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les lectures du tableau de bord de l'administration (EXT-127) : les comptes par rôle et les
 * nouveaux inscrits, l'état des modèles de Dali. Des nombres et des noms de modèles seulement :
 * aucune adresse, aucune clé, et rien pour un autre rôle.
 */
@IntegrationTest
class AdminDashboardReadingsIntegrationTest {

    private static final String ACCOUNTS = "/api/v1/admin/users/summary";
    private static final String DALI = "/api/v1/admin/statistics/dali";
    private static final String PREVIEW = "/api/v1/admin/role-previews/";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private JdbcTemplate jdbc;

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
    void theAdministrationCountsAccountsByRoleAndTheNewOnes() {
        String admin = login("admin@floorlight.test");
        JsonNode before = api.body(api.get(ACCOUNTS, admin));

        api.registerVerifiedClient("nouveau", "Nouvel inscrit");
        JsonNode summary = api.body(api.get(ACCOUNTS, admin));

        assertThat(summary.get("windowDays").asInt()).isEqualTo(7);
        assertThat(summary.get("createdRecently").asLong())
                .isEqualTo(before.get("createdRecently").asLong() + 1);
        JsonNode byRole = summary.get("activeByRole");
        for (String role : new String[] {"ADMIN", "INSTRUCTOR", "ANALYST", "TRADER"}) {
            assertThat(byRole.get(role).asLong()).as(role).isPositive();
        }
        assertThat(byRole.get("TRADER").asLong())
                .isEqualTo(before.get("activeByRole").get("TRADER").asLong() + 1);
        assertThat(summary.toString()).doesNotContain("@");
    }

    @Test
    void aTestAccountIsNotCountedAmongTheNewAccounts() {
        // EXT-242 : « 1 869 nouveaux comptes ces 7 derniers jours », parcours et démonstration compris
        String admin = login("admin@floorlight.test");
        JsonNode before = api.body(api.get(ACCOUNTS, admin));

        api.registerVerifiedClientAt(ApiClient.uniqueJourneyEmail("parcours"), "Parcours d'essai");
        JsonNode summary = api.body(api.get(ACCOUNTS, admin));

        assertThat(summary.get("createdRecently").asLong())
                .isEqualTo(before.get("createdRecently").asLong());
    }

    @Test
    void theAdministrationSeesDaliModelsWithoutAnyKey() {
        JsonNode usage = api.body(api.get(DALI, login("admin@floorlight.test")));

        assertThat(usage.has("isModelEnabled")).isTrue();
        assertThat(usage.get("models").isArray()).isTrue();
        assertThat(usage.toString()).doesNotContainIgnoringCase("key").doesNotContain("Bearer");
    }

    @Test
    void aRolePreviewShowsItsPermissionsReadOnlyAndEveryOpeningIsAudited() {
        String admin = login("admin@floorlight.test");
        Integer before = jdbc.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'ROLE_PREVIEW_OPENED' AND target_id = 'INSTRUCTOR'",
                Integer.class);

        JsonNode preview = api.body(api.post(PREVIEW + "INSTRUCTOR", Map.of(), admin));

        assertThat(preview.get("code").asString()).isEqualTo("INSTRUCTOR");
        assertThat(preview.get("permissions").toString())
                .contains("learner_progress:read", "competition:manage")
                .doesNotContain("game_room:play", "order:place");
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'ROLE_PREVIEW_OPENED'"
                                + " AND target_type = 'ROLE' AND target_id = 'INSTRUCTOR'",
                        Integer.class))
                .isEqualTo(before + 1);
        assertThat(api.post(PREVIEW + "SUPERHERO", Map.of(), admin)).hasStatus(400);
    }

    @Test
    void noOtherRoleReadsThem() {
        for (String email :
                new String[] {"trader@floorlight.test", "instructeur@floorlight.test", "analyste@floorlight.test"}) {
            String token = login(email);
            assertThat(api.get(ACCOUNTS, token)).as(email).hasStatus(403);
            assertThat(api.get(DALI, token)).as(email).hasStatus(403);
            assertThat(api.post(PREVIEW + "TRADER", Map.of(), token)).as(email).hasStatus(403);
        }
        assertThat(mockMvc.get().uri(ACCOUNTS).exchange()).hasStatus(401);
        assertThat(mockMvc.get().uri(DALI).exchange()).hasStatus(401);
    }
}
