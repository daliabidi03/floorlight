package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Gestion complète des utilisateurs (EXT-27, ADR-044) : pseudonyme, lien de réinitialisation,
 * déconnexion de toutes les sessions, suppression confirmée, actions groupées et historique par
 * compte — chacune vérifiée par le serveur et inscrite au journal d'audit.
 */
@IntegrationTest
class AdminUserLifecycleIntegrationTest {

    private static final String NEW_PASSWORD = "Un nouveau mot de passe solide 42";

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

    private List<String> auditActionsOn(String userId) {
        JsonNode page = api.body(api.get("/api/v1/admin/audit-logs?targetType=USER&targetId=" + userId, adminToken));
        return page.get("items")
                .valueStream()
                .map(entry -> entry.get("action").asString())
                .toList();
    }

    @Test
    void theAdministratorRenamesAnAccountWithoutWritingThePseudonymsToTheAuditLog() {
        String userId = idOf(api.registerVerifiedClient("renomme", "Ancien Nom"));

        assertThat(api.put(
                        "/api/v1/admin/users/" + userId + "/display-name",
                        Map.of("displayName", "Nouveau Nom"),
                        adminToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.displayName")
                .isEqualTo("Nouveau Nom");
        assertThat(api.put("/api/v1/admin/users/" + userId + "/display-name", Map.of("displayName", " "), adminToken))
                .hasStatus(400);

        // Le journal n'enregistre aucun pseudonyme : il est relu au moment de l'affichage
        JsonNode renamed = api.body(api.get(
                        "/api/v1/admin/audit-logs?action=USER_RENAMED&targetType=USER&targetId=" + userId, adminToken))
                .get("items")
                .get(0);
        assertThat(renamed.get("details").size()).isZero();
        assertThat(renamed.toString()).doesNotContain("Ancien Nom");
    }

    @Test
    void aResetLinkIsSentToTheAccountWhichChoosesItsNewPassword() {
        String email = api.registerVerifiedClient("lien-admin", "Lien");
        String userId = idOf(email);

        assertThat(api.post("/api/v1/admin/users/" + userId + "/password-reset", Map.of(), adminToken))
                .hasStatus(204);

        String token = mailer.last("PASSWORD_RESET", email).orElseThrow().token();
        assertThat(api.post("/api/v1/auth/password-reset/confirm", Map.of("token", token, "newPassword", NEW_PASSWORD)))
                .hasStatus(204);
        api.login(email, NEW_PASSWORD);
        assertThat(auditActionsOn(userId)).contains("PASSWORD_RESET_SENT_BY_ADMIN");
    }

    @Test
    void anInvitedAccountReceivesItsInvitationNotAResetLink() {
        String email = ApiClient.uniqueEmail("invite-lien");
        String userId = api.body(api.post(
                        "/api/v1/admin/users",
                        Map.of("email", email, "displayName", "Invité", "roles", List.of("ANALYST")),
                        adminToken))
                .get("id")
                .asString();

        assertThat(api.post("/api/v1/admin/users/" + userId + "/password-reset", Map.of(), adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("PASSWORD_RESET_NOT_ALLOWED");
    }

    @Test
    void revokingSessionsDisconnectsEveryDeviceButNotTheAdministratorThemself() {
        String email = api.registerVerifiedClient("sessions", "Sessions");
        Session phone = api.login(email, ApiClient.STRONG_PASSWORD);
        Session laptop = api.login(email, ApiClient.STRONG_PASSWORD);
        String userId = idOf(email);

        assertThat(api.delete("/api/v1/admin/users/" + userId + "/sessions", adminToken))
                .hasStatus(204);

        assertThat(api.refresh(phone.refreshToken())).hasStatus(401);
        assertThat(api.refresh(laptop.refreshToken())).hasStatus(401);
        api.login(email, ApiClient.STRONG_PASSWORD);
        assertThat(api.delete("/api/v1/admin/users/" + adminId + "/sessions", adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("CANNOT_REVOKE_OWN_SESSIONS_HERE");
    }

    @Test
    void deletionNeedsTheCopiedAddressThenErasesThePersonButKeepsTheHistory() {
        String email = api.registerVerifiedClient("supprime", "Supprimé");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        String userId = idOf(email);

        assertThat(api.post(
                        "/api/v1/admin/users/" + userId + "/deletion",
                        Map.of("confirmation", "autre@floorlight.test"),
                        adminToken))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("DELETION_NOT_CONFIRMED");
        assertThat(api.post(
                        "/api/v1/admin/users/" + userId + "/deletion",
                        Map.of("confirmation", email.toUpperCase()),
                        adminToken))
                .hasStatus(204);

        assertThat(api.get("/api/v1/admin/users/" + userId, adminToken)).hasStatus(404);
        assertThat(api.refresh(session.refreshToken())).hasStatus(401);
        assertThat(api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(401);
        assertThat(auditActionsOn(userId)).contains("USER_DELETED_BY_ADMIN", "USER_REGISTERED");
        assertThat(api.body(api.get("/api/v1/admin/users?query=" + email, adminToken))
                        .get("totalCount")
                        .asLong())
                .isZero();
    }

    @Test
    void theAdministratorDeletesTheirOwnAccountOnlyFromTheirProfile() {
        assertThat(api.post(
                        "/api/v1/admin/users/" + adminId + "/deletion",
                        Map.of("confirmation", "admin@floorlight.test"),
                        adminToken))
                .hasStatus(422)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("CANNOT_DELETE_SELF_HERE");
    }

    @Test
    void aBulkActionTreatsEachAccountAndSaysWhichOnesWereRefused() {
        String first = idOf(api.registerVerifiedClient("lot-un", "Lot Un"));
        String second = idOf(api.registerVerifiedClient("lot-deux", "Lot Deux"));

        JsonNode result = api.body(api.post(
                "/api/v1/admin/users/bulk-actions",
                Map.of("action", "DISABLE", "userIds", List.of(first, second, adminId)),
                adminToken));

        assertThat(result.get("doneCount").asInt()).isEqualTo(2);
        assertThat(result.get("refusedCount").asInt()).isEqualTo(1);
        JsonNode refused = result.get("outcomes")
                .valueStream()
                .filter(outcome -> !outcome.get("isDone").asBoolean())
                .findFirst()
                .orElseThrow();
        assertThat(refused.get("userId").asString()).isEqualTo(adminId);
        assertThat(refused.get("code").asString()).isEqualTo("CANNOT_DISABLE_SELF");
        assertThat(api.get("/api/v1/admin/users/" + first, adminToken))
                .bodyJson()
                .extractingPath("$.status")
                .isEqualTo("DISABLED");
        assertThat(auditActionsOn(second)).contains("USER_STATUS_CHANGED");

        assertThat(api.post(
                        "/api/v1/admin/users/bulk-actions",
                        Map.of("action", "ENABLE", "userIds", List.of(first, second)),
                        adminToken))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.doneCount")
                .isEqualTo(2);
    }

    @Test
    void aBulkActionIsLimitedToOneHundredAccountsAndNeedsAtLeastOne() {
        List<String> tooMany = Collections.nCopies(101, UUID.randomUUID().toString());

        assertThat(api.post(
                        "/api/v1/admin/users/bulk-actions", Map.of("action", "UNLOCK", "userIds", tooMany), adminToken))
                .hasStatus(400);
        assertThat(api.post(
                        "/api/v1/admin/users/bulk-actions",
                        Map.of("action", "UNLOCK", "userIds", List.of()),
                        adminToken))
                .hasStatus(400);
    }

    @Test
    void anUnknownAccountInABulkActionIsReportedNotFatal() {
        String known = idOf(api.registerVerifiedClient("lot-connu", "Connu"));
        String unknown = UUID.randomUUID().toString();

        JsonNode result = api.body(api.post(
                "/api/v1/admin/users/bulk-actions",
                Map.of("action", "REVOKE_SESSIONS", "userIds", List.of(known, unknown)),
                adminToken));

        assertThat(result.get("doneCount").asInt()).isEqualTo(1);
        assertThat(result.get("outcomes").get(1).get("code").asString()).isEqualTo("USER_NOT_FOUND");
    }
}
