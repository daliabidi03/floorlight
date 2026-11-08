package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Un test par refus d'accès attendu (SEC-02) : chaque rôle face à chaque zone protégée de la Phase 2.
 * Le contrôle a lieu côté serveur ; l'interface ne fait que masquer les menus.
 */
@IntegrationTest
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class AccessControlMatrixIntegrationTest {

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
    private final Map<Role, String> accessTokens = new EnumMap<>(Role.class);
    private String targetUserId;

    /** Une zone protégée : méthode, adresse (avec {@code {id}} pour le compte ciblé) et corps éventuel. */
    record ProtectedEndpoint(HttpMethod method, String uri, String body) {

        @Override
        public String toString() {
            return method + " " + uri;
        }
    }

    private static final List<ProtectedEndpoint> ADMIN_ENDPOINTS = List.of(
            new ProtectedEndpoint(HttpMethod.GET, "/api/v1/admin/users", null),
            new ProtectedEndpoint(HttpMethod.GET, "/api/v1/admin/users/{id}", null),
            new ProtectedEndpoint(
                    HttpMethod.POST,
                    "/api/v1/admin/users",
                    "{\"email\":\"invite-matrice-%s@floorlight.test\",\"displayName\":\"Invité\",\"roles\":[\"ANALYST\"]}"),
            new ProtectedEndpoint(HttpMethod.PUT, "/api/v1/admin/users/{id}/roles", "{\"roles\":[\"TRADER\"]}"),
            new ProtectedEndpoint(HttpMethod.PUT, "/api/v1/admin/users/{id}/status", "{\"status\":\"ACTIVE\"}"),
            new ProtectedEndpoint(HttpMethod.POST, "/api/v1/admin/users/{id}/unlock", null),
            new ProtectedEndpoint(HttpMethod.POST, "/api/v1/admin/users/{id}/totp-reset", null),
            new ProtectedEndpoint(HttpMethod.POST, "/api/v1/admin/users/{id}/invitation", null),
            // Gestion complète des utilisateurs (EXT-27)
            new ProtectedEndpoint(
                    HttpMethod.PUT, "/api/v1/admin/users/{id}/display-name", "{\"displayName\":\"Cible\"}"),
            new ProtectedEndpoint(HttpMethod.POST, "/api/v1/admin/users/{id}/password-reset", null),
            new ProtectedEndpoint(HttpMethod.DELETE, "/api/v1/admin/users/{id}/sessions", null),
            new ProtectedEndpoint(
                    HttpMethod.POST,
                    "/api/v1/admin/users/{id}/deletion",
                    "{\"confirmation\":\"cible@floorlight.test\"}"),
            new ProtectedEndpoint(
                    HttpMethod.POST,
                    "/api/v1/admin/users/bulk-actions",
                    "{\"action\":\"UNLOCK\",\"userIds\":[\"%s\"]}"),
            new ProtectedEndpoint(HttpMethod.GET, "/api/v1/admin/roles", null),
            new ProtectedEndpoint(HttpMethod.GET, "/api/v1/admin/permissions", null),
            new ProtectedEndpoint(HttpMethod.GET, "/api/v1/admin/audit-logs", null),
            new ProtectedEndpoint(HttpMethod.GET, "/api/v1/admin/audit-logs/actions", null),
            new ProtectedEndpoint(HttpMethod.POST, "/api/v1/admin/audit-logs/verification", null));

    @BeforeAll
    void openOneSessionPerRole() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        for (DemoAccountsService.DemoAccount demo : DemoAccountsService.DEMO_ACCOUNTS) {
            accessTokens.put(
                    demo.role(),
                    api.login(demo.email(), TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken());
        }
        String targetEmail = api.registerVerifiedClient("cible-matrice", "Cible");
        String adminToken = accessTokens.get(Role.ADMIN);
        MvcTestResult search = api.get("/api/v1/admin/users?query=" + targetEmail, adminToken);
        targetUserId = api.body(search).get("items").get(0).get("id").asString();
    }

    private MvcTestResult call(ProtectedEndpoint endpoint, String accessToken) {
        String uri = endpoint.uri().replace("{id}", targetUserId);
        MockMvcTester.MockMvcRequestBuilder builder =
                mockMvc.method(endpoint.method()).uri(uri);
        if (accessToken != null) {
            builder.header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken);
        }
        if (endpoint.body() != null) {
            builder.contentType(MediaType.APPLICATION_JSON)
                    .content(endpoint.body().formatted(UUID.randomUUID()));
        }
        return builder.exchange();
    }

    Stream<Arguments> nonAdminRolesFacingAdminZones() {
        return Stream.of(Role.TRADER, Role.ANALYST, Role.INSTRUCTOR)
                .flatMap(role -> ADMIN_ENDPOINTS.stream().map(endpoint -> Arguments.of(role, endpoint)));
    }

    @ParameterizedTest(name = "{0} → {1} : 403")
    @MethodSource("nonAdminRolesFacingAdminZones")
    void nonAdminRolesAreRefusedEveryAdministrationZone(Role role, ProtectedEndpoint endpoint) {
        assertThat(call(endpoint, accessTokens.get(role)))
                .hasStatus(403)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("FORBIDDEN");
    }

    Stream<ProtectedEndpoint> adminZones() {
        return ADMIN_ENDPOINTS.stream();
    }

    @ParameterizedTest(name = "anonyme → {0} : 401")
    @MethodSource("adminZones")
    void anonymousVisitorsAreRefusedEveryAdministrationZone(ProtectedEndpoint endpoint) {
        assertThat(call(endpoint, null)).hasStatus(401);
    }

    @ParameterizedTest(name = "ADMIN → {0} : autorisé")
    @MethodSource("adminZones")
    void theAdministratorReachesEveryAdministrationZone(ProtectedEndpoint endpoint) {
        int status = call(endpoint, accessTokens.get(Role.ADMIN)).getResponse().getStatus();

        // Autorisé : la requête est traitée (2xx), ou refusée pour une règle métier (ex. 422), jamais 401/403
        assertThat(status).isNotIn(401, 403).isLessThan(500);
    }

    @ParameterizedTest(name = "{0} → son propre profil : autorisé")
    @MethodSource("everyRole")
    void everyRoleReachesItsOwnProfile(Role role) {
        assertThat(api.get("/api/v1/me", accessTokens.get(role))).hasStatusOk();
    }

    Stream<Role> everyRole() {
        return Stream.of(Role.values());
    }

    @Test
    void aRefusalIsRecordedInTheAuditLog() {
        Integer before = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'ACCESS_DENIED'", Integer.class);

        assertThat(api.get("/api/v1/admin/audit-logs", accessTokens.get(Role.TRADER)))
                .hasStatus(403);

        Map<String, Object> last = jdbcTemplate.queryForMap(
                "SELECT target_id, actor_roles FROM core.audit_logs WHERE action = 'ACCESS_DENIED' ORDER BY id DESC LIMIT 1");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'ACCESS_DENIED'", Integer.class))
                .isEqualTo(before + 1);
        assertThat(last)
                .containsEntry("target_id", "GET /api/v1/admin/audit-logs")
                .containsEntry("actor_roles", "TRADER");
    }

    @Test
    void permissionsComeFromTheRolesInTheToken() {
        MvcTestResult instructor = api.get("/api/v1/me", accessTokens.get(Role.INSTRUCTOR));
        MvcTestResult analyst = api.get("/api/v1/me", accessTokens.get(Role.ANALYST));

        assertThat(api.body(instructor).get("permissions").toString())
                .contains("learning_content:manage")
                .doesNotContain("stress_test:run");
        assertThat(api.body(analyst).get("permissions").toString())
                .contains("stress_test:run")
                .doesNotContain("order:place");
    }
}
