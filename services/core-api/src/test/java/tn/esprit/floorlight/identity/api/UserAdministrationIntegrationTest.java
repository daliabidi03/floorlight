package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Écran « Utilisateurs & rôles » (ADM-01, CTX-01) : invitation des collaborateurs, rôles, désactivation,
 * déverrouillage, réinitialisation de la 2FA, recherche — et les règles qui protègent la plateforme.
 */
@IntegrationTest
class UserAdministrationIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private String adminToken;
    private String adminId;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        adminId = api.body(api.get("/api/v1/me", adminToken)).get("id").asString();
    }

    private String idOf(String email) {
        return api.body(api.get("/api/v1/admin/users?query=" + email, adminToken))
                .get("items")
                .get(0)
                .get("id")
                .asString();
    }

    @Test
    void anInvitedCollaboratorChoosesTheirPasswordThenLogsInWithTheirRoles() {
        String email = ApiClient.uniqueEmail("collaborateur");
        MvcTestResult invitation = api.post(
                "/api/v1/admin/users",
                Map.of("email", email, "displayName", "Formateur", "roles", List.of("INSTRUCTOR")),
                adminToken);

        assertThat(invitation).hasStatus(201);
        assertThat(invitation.getResponse().getHeader("Location")).startsWith("/api/v1/admin/users/");
        JsonNode invited = api.body(invitation);
        assertThat(invited.get("status").asString()).isEqualTo("INVITED");
        assertThat(invited.get("accountType").asString()).isEqualTo("COLLABORATOR");

        String token = mailer.last("INVITATION", email).orElseThrow().token();
        assertThat(api.post(
                        "/api/v1/auth/invitations/accept",
                        Map.of("token", token, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(204);
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        JsonNode profile = api.body(api.get("/api/v1/me", session.accessToken()));
        assertThat(profile.get("roles").get(0).asString()).isEqualTo("INSTRUCTOR");
        assertThat(profile.get("permissions").toString()).contains("learning_content:manage");
    }

    @Test
    void aClientCannotReceiveAdministratorOrInstructorRoles() {
        String clientId = idOf(api.registerVerifiedClient("client-role", "Client"));

        assertThat(api.put("/api/v1/admin/users/" + clientId + "/roles", Map.of("roles", List.of("ADMIN")), adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("ROLE_RESERVED_FOR_COLLABORATORS");
        assertThat(api.put(
                        "/api/v1/admin/users/" + clientId + "/roles",
                        Map.of("roles", List.of("TRADER", "ANALYST")),
                        adminToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.roles")
                .isEqualTo(List.of("ANALYST", "TRADER"));
    }

    @Test
    void theAdministratorCannotLockThemselvesOut() {
        assertThat(api.put("/api/v1/admin/users/" + adminId + "/roles", Map.of("roles", List.of("TRADER")), adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("CANNOT_REMOVE_OWN_ADMIN_ROLE");
        assertThat(api.put("/api/v1/admin/users/" + adminId + "/status", Map.of("status", "DISABLED"), adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("CANNOT_DISABLE_SELF");
    }

    @Test
    void theLastActiveAdministratorCannotDeleteTheirAccount() {
        assertThat(api.post("/api/v1/me/deletion", Map.of("password", TestKeys.DEMO_ACCOUNTS_PASSWORD), adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("LAST_ADMIN");
    }

    @Test
    void disablingAnAccountClosesItsSessionsAndBlocksLogin() {
        String email = api.registerVerifiedClient("desactive", "Desactive");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        String userId = idOf(email);

        assertThat(api.put("/api/v1/admin/users/" + userId + "/status", Map.of("status", "DISABLED"), adminToken))
                .hasStatusOk();

        assertThat(api.refresh(session.refreshToken())).hasStatus(401);
        assertThat(api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(401);

        assertThat(api.put("/api/v1/admin/users/" + userId + "/status", Map.of("status", "ACTIVE"), adminToken))
                .hasStatusOk();
        api.login(email, ApiClient.STRONG_PASSWORD);
    }

    @Test
    void anAdministratorUnlocksAnAccountLockedByFailures() {
        String email = api.registerVerifiedClient("verrou", "Verrou");
        for (int attempt = 1; attempt <= 5; attempt++) {
            api.post("/api/v1/auth/login", Map.of("email", email, "password", "mauvais mot de passe"));
        }
        String userId = idOf(email);
        assertThat(api.get("/api/v1/admin/users/" + userId, adminToken))
                .bodyJson()
                .extractingPath("$.isLocked")
                .isEqualTo(true);

        assertThat(api.post("/api/v1/admin/users/" + userId + "/unlock", Map.of(), adminToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.isLocked")
                .isEqualTo(false);
        api.login(email, ApiClient.STRONG_PASSWORD);
    }

    @Test
    void searchFindsByExactEmailByPseudonymByRoleAndPaginates() {
        String email = api.registerVerifiedClient("recherche", "Pseudonyme Recherché");

        assertThat(api.body(api.get("/api/v1/admin/users?query=" + email.toUpperCase(), adminToken))
                        .get("totalCount")
                        .asLong())
                .isEqualTo(1);
        assertThat(api.body(api.get("/api/v1/admin/users?query=recherch", adminToken))
                        .get("totalCount")
                        .asLong())
                .isPositive();
        JsonNode admins = api.body(api.get("/api/v1/admin/users?role=ADMIN&accountType=COLLABORATOR", adminToken));
        assertThat(admins.get("items").toString()).contains("Admin (démo)").doesNotContain("Pseudonyme Recherché");
        JsonNode firstPage = api.body(api.get("/api/v1/admin/users?size=1&page=0", adminToken));
        assertThat(firstPage.get("items").size()).isEqualTo(1);
        assertThat(api.body(api.get("/api/v1/admin/users?size=100000", adminToken))
                        .get("size")
                        .asInt())
                .isEqualTo(100);
    }

    @Test
    void anInvitationCannotReuseAnExistingAddress() {
        String email = api.registerVerifiedClient("deja-pris", "Deja");

        assertThat(api.post(
                        "/api/v1/admin/users",
                        Map.of("email", email, "displayName", "Copie", "roles", List.of("ANALYST")),
                        adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("EMAIL_ALREADY_USED");
    }

    @Test
    void rolesAndPermissionsAreListedForTheScreen() {
        JsonNode roles = api.body(api.get("/api/v1/admin/roles", adminToken));

        assertThat(roles.size()).isEqualTo(4);
        assertThat(roles.toString()).contains("Administrateur").contains("stress_test:run");
        // 25 permissions, plus « game_room:manage » de la Salle des jeux administrée (V70, EXT-47),
        // « announcements:send » des annonces (V72, EXT-55) et « game_room:play », jouer les
        // niveaux (V90, EXT-123), et « stress_results:read », lire les stress tests publiés (V91,
        // EXT-138)
        JsonNode permissions = api.body(api.get("/api/v1/admin/permissions", adminToken));
        assertThat(permissions.size()).isEqualTo(29);
        assertThat(permissions.toString())
                .contains("game_room:manage", "announcements:send", "game_room:play", "stress_results:read");
    }
}
