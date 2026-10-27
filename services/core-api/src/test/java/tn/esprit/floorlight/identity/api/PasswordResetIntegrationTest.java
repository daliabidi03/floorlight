package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.json.JsonMapper;

/** Mot de passe oublié (SEC-01) : lien à usage unique de 30 minutes, sessions fermées, aucune énumération. */
@IntegrationTest
class PasswordResetIntegrationTest {

    private static final String NEW_PASSWORD = "un nouveau départ en bourse";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private TestClock clock;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    private String requestResetLink(String email) {
        assertThat(api.post("/api/v1/auth/password-reset/request", Map.of("email", email)))
                .hasStatus(202);
        return mailer.last("PASSWORD_RESET", email).orElseThrow().token();
    }

    @Test
    void theLinkSetsANewPasswordOnceAndClosesEveryOpenSession() {
        String email = api.registerVerifiedClient("oubli", "Oubli");
        Session openSession = api.login(email, ApiClient.STRONG_PASSWORD);
        String token = requestResetLink(email);

        // Mot de passe trop faible : refusé, et le lien reste utilisable
        assertThat(api.post("/api/v1/auth/password-reset/confirm", Map.of("token", token, "newPassword", "court")))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("PASSWORD_POLICY");
        assertThat(api.post("/api/v1/auth/password-reset/confirm", Map.of("token", token, "newPassword", NEW_PASSWORD)))
                .hasStatus(204);

        assertThat(api.post("/api/v1/auth/password-reset/confirm", Map.of("token", token, "newPassword", NEW_PASSWORD)))
                .hasStatus(400);
        assertThat(api.refresh(openSession.refreshToken())).hasStatus(401);
        assertThat(api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .hasStatus(401);
        api.login(email, NEW_PASSWORD);
    }

    @Test
    void theLinkExpiresAfterThirtyMinutes() {
        String email = api.registerVerifiedClient("expiration", "Expiration");
        String token = requestResetLink(email);

        clock.advance(Duration.ofMinutes(31));

        assertThat(api.post("/api/v1/auth/password-reset/confirm", Map.of("token", token, "newPassword", NEW_PASSWORD)))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("TOKEN_INVALID");
    }

    @Test
    void anUnknownAddressGetsTheSameAnswerAndNoEmail() {
        String unknown = ApiClient.uniqueEmail("personne");
        String known = api.registerVerifiedClient("connu", "Connu");

        MvcTestResult forUnknown = api.post("/api/v1/auth/password-reset/request", Map.of("email", unknown));
        MvcTestResult forKnown = api.post("/api/v1/auth/password-reset/request", Map.of("email", known));

        assertThat(forUnknown).hasStatus(202);
        assertThat(api.body(forUnknown)).isEqualTo(api.body(forKnown));
        assertThat(mailer.sentTo(unknown)).isEmpty();
    }

    @Test
    void aNewLinkCancelsThePreviousOne() {
        String email = api.registerVerifiedClient("double-lien", "Double");
        String first = requestResetLink(email);
        String second = requestResetLink(email);

        assertThat(api.post("/api/v1/auth/password-reset/confirm", Map.of("token", first, "newPassword", NEW_PASSWORD)))
                .hasStatus(400);
        assertThat(api.post(
                        "/api/v1/auth/password-reset/confirm", Map.of("token", second, "newPassword", NEW_PASSWORD)))
                .hasStatus(204);
    }
}
