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
import tn.esprit.floorlight.identity.domain.Base32;
import tn.esprit.floorlight.identity.domain.Totp;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Double authentification TOTP optionnelle (SEC-01) : activation, connexion en deux étapes, rejeu refusé. */
@IntegrationTest
class TotpIntegrationTest {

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

    /** Ce que calculerait l'application d'authentification du téléphone à l'instant donné. */
    private String codeFromPhone(String secret) {
        return Totp.codeAt(Base32.decode(secret), Totp.timeStepAt(clock.instant()), Totp.CODE_DIGITS);
    }

    private String enableTotp(String accessToken) {
        MvcTestResult setup = api.post("/api/v1/me/totp/setup", Map.of(), accessToken);
        assertThat(setup).hasStatusOk();
        String secret = api.body(setup).get("secret").asString();
        assertThat(api.body(setup).get("provisioningUri").asString())
                .startsWith("otpauth://totp/Floorlight:")
                .contains("secret=" + secret);

        assertThat(api.post("/api/v1/me/totp/enable", Map.of("code", "000000"), accessToken))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("TOTP_INVALID");
        assertThat(api.post("/api/v1/me/totp/enable", Map.of("code", codeFromPhone(secret)), accessToken))
                .hasStatus(204);
        return secret;
    }

    @Test
    void onceEnabledLoginRequiresTheCodeAndACodeCannotBeReplayed() {
        String email = api.registerVerifiedClient("totp", "Totp");
        String secret = enableTotp(api.login(email, ApiClient.STRONG_PASSWORD).accessToken());
        // Le titulaire est prévenu par e-mail (EXT-52)
        assertThat(mailer.last("TOTP_ENABLED", email)).isPresent();

        // Étape 1 : mot de passe correct → défi
        MvcTestResult firstStep =
                api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD));
        JsonNode challenge = api.body(firstStep);
        assertThat(challenge.get("status").asString()).isEqualTo("TOTP_REQUIRED");
        assertThat(challenge.get("accessToken").isNull()).isTrue();
        assertThat(firstStep.getResponse().getCookie(ApiClient.REFRESH_COOKIE)).isNull();

        // Code faux → refusé ; code juste → connecté
        String challengeToken = challenge.get("challengeToken").asString();
        assertThat(api.post("/api/v1/auth/login/totp", Map.of("challengeToken", challengeToken, "code", "123456")))
                .hasStatus(401);
        clock.advance(Duration.ofSeconds(Totp.TIME_STEP_SECONDS));
        String code = codeFromPhone(secret);
        MvcTestResult secondStep =
                api.post("/api/v1/auth/login/totp", Map.of("challengeToken", challengeToken, "code", code));
        assertThat(secondStep).hasStatusOk();
        assertThat(api.body(secondStep).get("status").asString()).isEqualTo("AUTHENTICATED");

        // Le même code, intercepté, ne permet pas une seconde connexion
        String newChallenge = api.body(
                        api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .get("challengeToken")
                .asString();
        assertThat(api.post("/api/v1/auth/login/totp", Map.of("challengeToken", newChallenge, "code", code)))
                .hasStatus(401);
    }

    @Test
    void theChallengeExpiresAfterFiveMinutes() {
        String email = api.registerVerifiedClient("defi", "Defi");
        String secret = enableTotp(api.login(email, ApiClient.STRONG_PASSWORD).accessToken());
        String challengeToken = api.body(
                        api.post("/api/v1/auth/login", Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .get("challengeToken")
                .asString();

        clock.advance(Duration.ofMinutes(6));

        assertThat(api.post(
                        "/api/v1/auth/login/totp",
                        Map.of("challengeToken", challengeToken, "code", codeFromPhone(secret))))
                .hasStatus(401);
    }

    @Test
    void disablingRequiresThePasswordAndACurrentCode() {
        String email = api.registerVerifiedClient("desactivation", "Desactivation");
        String accessToken = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        String secret = enableTotp(accessToken);
        clock.advance(Duration.ofSeconds(Totp.TIME_STEP_SECONDS));

        assertThat(api.post(
                        "/api/v1/me/totp/disable",
                        Map.of("password", "pas le bon mot de passe", "code", codeFromPhone(secret)),
                        accessToken))
                .hasStatus(400);
        assertThat(api.post(
                        "/api/v1/me/totp/disable",
                        Map.of("password", ApiClient.STRONG_PASSWORD, "code", codeFromPhone(secret)),
                        accessToken))
                .hasStatus(204);
        assertThat(api.get("/api/v1/me", accessToken))
                .bodyJson()
                .extractingPath("$.isTotpEnabled")
                .isEqualTo(false);
    }
}
