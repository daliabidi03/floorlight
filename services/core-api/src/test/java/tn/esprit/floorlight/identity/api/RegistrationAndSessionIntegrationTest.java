package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.http.Cookie;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.identity.application.IdentityProperties;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.json.JsonMapper;

/**
 * Parcours complet (SEC-01) : inscription, vérification de l'e-mail, connexion, profil,
 * rafraîchissement avec rotation, détection de la réutilisation d'un jeton volé, déconnexion.
 */
@IntegrationTest
class RegistrationAndSessionIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TestClock clock;

    @Autowired
    private IdentityProperties properties;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    @Test
    void aNewClientRegistersVerifiesTheirEmailThenLogsIn() {
        String email = ApiClient.uniqueEmail("inscription");
        MvcTestResult registration = api.post(
                "/api/v1/auth/register",
                Map.of("email", email, "displayName", "Yasmine", "password", ApiClient.STRONG_PASSWORD));
        assertThat(registration).hasStatus(202);

        // Avant la vérification de l'e-mail : connexion refusée avec une explication
        assertThat(api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(403)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("EMAIL_NOT_VERIFIED");

        String token = mailer.last("EMAIL_VERIFICATION", email).orElseThrow().token();
        assertThat(api.post("/api/v1/auth/email-verification", Map.of("token", token)))
                .hasStatus(204);
        // Le lien ne sert qu'une fois
        assertThat(api.post("/api/v1/auth/email-verification", Map.of("token", token)))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("TOKEN_INVALID");

        Session session = api.login(email.toUpperCase(), ApiClient.STRONG_PASSWORD);
        MvcTestResult profile = api.get("/api/v1/me", session.accessToken());
        assertThat(profile).hasStatusOk();
        assertThat(api.body(profile).get("email").asString()).isEqualTo(email);
        assertThat(api.body(profile).get("roles").get(0).asString()).isEqualTo("TRADER");
        assertThat(api.body(profile).get("accountType").asString()).isEqualTo("CLIENT");
        assertThat(api.body(profile).get("permissions").toString())
                .contains("order:place")
                .doesNotContain("user:manage");
    }

    @Test
    void theRefreshCookieIsHttpOnlySecureStrictAndLimitedToTheAuthenticationRoutes() {
        String email = api.registerVerifiedClient("cookie", "Cookie");

        MvcTestResult login =
                api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD));

        String setCookie = login.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertThat(setCookie)
                .startsWith(ApiClient.REFRESH_COOKIE + "=")
                .contains("HttpOnly")
                .contains("Secure")
                .contains("SameSite=Strict")
                .contains("Path=/api/v1/auth")
                .contains("Max-Age=604800");
        assertThat(api.body(login).get("status").asString()).isEqualTo("AUTHENTICATED");
        assertThat(api.body(login).toString()).doesNotContain(ApiClient.refreshCookieOf(login));
    }

    @Test
    void refreshingRotatesTheCookieAndReusingAnOldOneRevokesTheWholeSession() {
        String email = api.registerVerifiedClient("rotation", "Rotation");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);

        MvcTestResult refreshed = api.refresh(session.refreshToken());
        assertThat(refreshed).hasStatusOk();
        String nextRefreshToken = ApiClient.refreshCookieOf(refreshed);
        assertThat(nextRefreshToken).isNotEqualTo(session.refreshToken());
        assertThat(api.get("/api/v1/me", api.body(refreshed).get("accessToken").asString()))
                .hasStatusOk();

        // Un voleur rejoue l'ancien cookie après la fenêtre de grâce : refusé, et toute la famille est révoquée
        clock.advance(properties.refreshTokenGracePeriod());
        assertThat(api.refresh(session.refreshToken()))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("SESSION_EXPIRED");
        assertThat(api.refresh(nextRefreshToken)).hasStatus(401);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'REFRESH_TOKEN_REUSED'", Integer.class))
                .isPositive();
    }

    @Test
    void logoutRevokesTheSessionAndClearsTheCookie() {
        String email = api.registerVerifiedClient("deconnexion", "Logout");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);

        MvcTestResult logout = mockMvc.post()
                .uri("/api/v1/auth/logout")
                .cookie(new Cookie(ApiClient.REFRESH_COOKIE, session.refreshToken()))
                .exchange();

        assertThat(logout).hasStatus(204);
        assertThat(logout.getResponse().getHeader(HttpHeaders.SET_COOKIE)).contains("Max-Age=0");
        assertThat(api.refresh(session.refreshToken())).hasStatus(401);
    }

    @Test
    void refreshWithoutCookieIsRejected() {
        assertThat(mockMvc.post().uri("/api/v1/auth/refresh"))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("SESSION_EXPIRED");
    }

    @Test
    void aWeakPasswordIsRefusedWithTheReasons() {
        MvcTestResult result = api.post(
                "/api/v1/auth/register",
                Map.of("email", ApiClient.uniqueEmail("faible"), "displayName", "Faible", "password", "azerty123456"));

        assertThat(result).hasStatus(400).bodyJson().extractingPath("$.code").isEqualTo("PASSWORD_POLICY");
        assertThat(api.body(result).get("violations").toString()).contains("plus utilisés");
    }

    @Test
    void registeringAnExistingAddressGivesTheSameAnswerAndWarnsTheOwner() {
        String email = api.registerVerifiedClient("existant", "Existant");

        MvcTestResult again = api.post(
                "/api/v1/auth/register",
                Map.of("email", email, "displayName", "Intrus", "password", "une autre phrase de passe"));
        MvcTestResult fresh = api.post(
                "/api/v1/auth/register",
                Map.of(
                        "email",
                        ApiClient.uniqueEmail("nouveau"),
                        "displayName",
                        "Nouveau",
                        "password",
                        ApiClient.STRONG_PASSWORD));

        assertThat(again).hasStatus(202);
        assertThat(api.body(again)).isEqualTo(api.body(fresh));
        assertThat(mailer.last("REGISTRATION_ATTEMPT", email)).isPresent();
    }

    @Test
    void invalidInputsAreRejectedWithFieldErrors() {
        MvcTestResult result =
                api.post("/api/v1/auth/register", Map.of("email", "pas-un-email", "displayName", "", "password", "x"));

        assertThat(result).hasStatus(400).bodyJson().extractingPath("$.code").isEqualTo("VALIDATION_FAILED");
        assertThat(api.body(result).get("errors").toString()).contains("email").contains("displayName");
    }

    @Test
    void aMalformedBodyIsA400NotA500() {
        assertThat(mockMvc.post()
                        .uri("/api/v1/auth/login")
                        .contentType("application/json")
                        .content("{\"email\":"))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("MALFORMED_REQUEST");
    }
}
