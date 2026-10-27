package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Injections (SEC-06) : les textes saisis sont toujours traités comme des données, jamais comme du SQL
 * ni comme du HTML. Aucune tentative ne provoque d'erreur 500 ni ne révèle de données.
 */
@IntegrationTest
class InjectionIntegrationTest {

    private static final String[] SQL_INJECTIONS = {
        "' OR '1'='1", "admin@floorlight.test' --", "'; DROP TABLE core.users; --", "%", "_", "\\"
    };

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

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
    }

    private String adminToken() {
        return api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    @ParameterizedTest(name = "connexion avec « {0} »")
    @ValueSource(strings = {"' OR '1'='1", "admin@floorlight.test' --", "\" OR \"\"=\"", "admin@floorlight.test\u0000"})
    void sqlInLoginFieldsNeverAuthenticates(String injection) {
        MvcTestResult result = api.post("/api/v1/auth/login", Map.of("email", injection, "password", injection));

        assertThat(result.getResponse().getStatus()).isIn(400, 401);
    }

    @Test
    void sqlInTheUserSearchIsSearchedLiterally() {
        String token = adminToken();
        for (String injection : SQL_INJECTIONS) {
            MvcTestResult result = api.get("/api/v1/admin/users?query=" + encode(injection), token);
            assertThat(result).hasStatusOk();
            assertThat(api.body(result).get("totalCount").asLong())
                    .as(injection)
                    .isZero();
        }
        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM core.users", Integer.class))
                .isPositive();
    }

    @Test
    void sqlInTheAuditFiltersIsSearchedLiterally() {
        MvcTestResult result = api.get(
                "/api/v1/admin/audit-logs?targetId=" + encode("' OR '1'='1") + "&targetType=" + encode("x' --"),
                adminToken());

        assertThat(result).hasStatusOk();
        assertThat(api.body(result).get("totalCount").asLong()).isZero();
    }

    @Test
    void malformedIdentifiersAreRejectedWith400() {
        assertThat(api.get("/api/v1/admin/users/1%20OR%201=1", adminToken())).hasStatus(400);
        assertThat(api.get("/api/v1/admin/users?role=SUPERADMIN", adminToken())).hasStatus(400);
    }

    @Test
    void htmlInADisplayNameIsStoredAndReturnedAsPlainText() {
        String script = "<script>alert(1)</script>";
        String email = ApiClient.uniqueEmail("xss");
        assertThat(api.post(
                        "/api/v1/auth/register",
                        Map.of("email", email, "displayName", script, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(202);
        String token = mailer.last("EMAIL_VERIFICATION", email).orElseThrow().token();
        api.post("/api/v1/auth/email-verification", Map.of("token", token));

        MvcTestResult profile = api.get(
                "/api/v1/me", api.login(email, ApiClient.STRONG_PASSWORD).accessToken());

        assertThat(profile.getResponse().getContentType()).startsWith("application/json");
        assertThat(api.body(profile).get("displayName").asString()).isEqualTo(script);
    }

    private static String encode(String text) {
        return URLEncoder.encode(text, StandardCharsets.UTF_8);
    }
}
