package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Profil (EXT-08, SEC-05) : préférences, pseudonyme, mot de passe, export et suppression des données. */
@IntegrationTest
class AccountLifecycleIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @Test
    void preferencesHaveDefaultsAndAreSavedInTheProfile() {
        String email = api.registerVerifiedClient("preferences", "Preferences");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();

        // Thème non choisi : l'interface suit la préférence du système (étape A, NFR-04)
        JsonNode defaults = api.body(api.get("/api/v1/me/preferences", token));
        assertThat(defaults.get("theme").isNull()).isTrue();
        assertThat(defaults.get("referenceCurrency").asString()).isEqualTo("USD");
        assertThat(defaults.get("timezone").asString()).isEqualTo("Africa/Tunis");
        // Un seul mode (guidé) et une seule palette : ces réglages n'existent plus
        assertThat(defaults.has("interfaceMode")).isFalse();
        assertThat(defaults.has("isColorblindPalette")).isFalse();

        Map<String, Object> light = Map.of("theme", "LIGHT", "referenceCurrency", "TND", "timezone", "Europe/Paris");
        assertThat(api.put("/api/v1/me/preferences", light, token)).hasStatusOk();
        JsonNode saved = api.body(api.get("/api/v1/me/preferences", token));
        assertThat(saved.get("theme").asString()).isEqualTo("LIGHT");
        assertThat(saved.get("referenceCurrency").asString()).isEqualTo("TND");

        Map<String, Object> backToSystem = new HashMap<>(light);
        backToSystem.put("theme", null);
        assertThat(api.put("/api/v1/me/preferences", backToSystem, token)).hasStatusOk();
        assertThat(api.body(api.get("/api/v1/me/preferences", token))
                        .get("theme")
                        .isNull())
                .isTrue();

        Map<String, Object> badTimezone = new HashMap<>(light);
        badTimezone.put("timezone", "Lune/Tranquillité");
        assertThat(api.put("/api/v1/me/preferences", badTimezone, token)).hasStatus(400);
        Map<String, Object> badCurrency = new HashMap<>(light);
        badCurrency.put("referenceCurrency", "BTC");
        assertThat(api.put("/api/v1/me/preferences", badCurrency, token)).hasStatus(400);
        Map<String, Object> badTheme = new HashMap<>(light);
        badTheme.put("theme", "DALTONIEN");
        assertThat(api.put("/api/v1/me/preferences", badTheme, token)).hasStatus(400);
    }

    @Test
    void changingThePasswordClosesOtherSessionsAndRenewsThisOne() {
        String email = api.registerVerifiedClient("changement", "Changement");
        Session other = api.login(email, ApiClient.STRONG_PASSWORD);
        Session current = api.login(email, ApiClient.STRONG_PASSWORD);

        assertThat(api.put(
                        "/api/v1/me/password",
                        Map.of("currentPassword", "pas le bon", "newPassword", "une toute nouvelle phrase"),
                        current.accessToken()))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("PASSWORD_INCORRECT");
        MvcTestResult changed = api.put(
                "/api/v1/me/password",
                Map.of("currentPassword", ApiClient.STRONG_PASSWORD, "newPassword", "une toute nouvelle phrase"),
                current.accessToken());

        assertThat(changed).hasStatusOk();
        assertThat(api.refresh(other.refreshToken())).hasStatus(401);
        assertThat(api.refresh(ApiClient.refreshCookieOf(changed))).hasStatusOk();
    }

    @Test
    void theExportContainsTheAccountAndItsAuditTrailWithoutSecrets() {
        String email = api.registerVerifiedClient("export", "Export");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();

        MvcTestResult export = api.get("/api/v1/me/export", token);

        assertThat(export).hasStatusOk();
        assertThat(export.getResponse().getHeader(HttpHeaders.CONTENT_DISPOSITION))
                .contains("attachment")
                .contains("floorlight-mes-donnees.json");
        JsonNode body = api.body(export);
        assertThat(body.get("compte").get("email").asString()).isEqualTo(email);
        assertThat(body.get("compte")
                        .get("preferences")
                        .get("referenceCurrency")
                        .asString())
                .isEqualTo("USD");
        assertThat(body.get("journalAudit").toString())
                .contains("USER_REGISTERED")
                .contains("LOGIN_SUCCEEDED");
        assertThat(body.toString())
                .doesNotContain("argon2")
                .doesNotContain("passwordHash")
                .doesNotContain("totpSecret");
    }

    @Test
    void deletingTheAccountErasesPersonalDataButKeepsTheAuditTrail() {
        String email = api.registerVerifiedClient("suppression", "Suppression");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        String userId =
                api.body(api.get("/api/v1/me", session.accessToken())).get("id").asString();

        assertThat(api.post("/api/v1/me/deletion", Map.of("password", "pas le bon"), session.accessToken()))
                .hasStatus(400);
        MvcTestResult deletion =
                api.post("/api/v1/me/deletion", Map.of("password", ApiClient.STRONG_PASSWORD), session.accessToken());

        assertThat(deletion).hasStatus(204);
        assertThat(deletion.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=0");
        Map<String, Object> row =
                jdbcTemplate.queryForMap("SELECT * FROM core.users WHERE id = CAST(? AS uuid)", userId);
        assertThat(row.get("email_encrypted")).isNull();
        assertThat(row.get("email_lookup")).isNull();
        assertThat(row.get("password_hash")).isNull();
        assertThat(row.get("display_name")).isEqualTo("Compte supprimé");
        assertThat(row.get("status")).isEqualTo("DELETED");
        assertThat(api.refresh(session.refreshToken())).hasStatus(401);
        assertThat(api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(401);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE actor_id = CAST(? AS uuid) AND action = 'ACCOUNT_DELETED'",
                        Integer.class,
                        userId))
                .isEqualTo(1);
        // L'adresse est de nouveau libre
        assertThat(api.post(
                        "/api/v1/auth/register",
                        Map.of("email", email, "displayName", "Retour", "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(202);
        assertThat(mailer.last("EMAIL_VERIFICATION", email)).isPresent();
    }

    @Test
    void theDisplayNameCanBeChanged() {
        String email = api.registerVerifiedClient("pseudo", "Ancien");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();

        assertThat(mockMvc.patch()
                        .uri("/api/v1/me")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType("application/json")
                        .content("{\"displayName\":\"  Nouveau  \"}"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.displayName")
                .isEqualTo("Nouveau");
    }
}
