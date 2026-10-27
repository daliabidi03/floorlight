package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.json.JsonMapper;

/** Attaque par force brute (SEC-01) : verrouillage après 5 échecs, même message pour tous les refus. */
@IntegrationTest
class BruteForceProtectionIntegrationTest {

    private static final String WRONG_PASSWORD = "ce n'est pas le bon mot de passe";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private TestClock clock;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;

    @BeforeEach
    void createClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @AfterEach
    void resetClock() {
        clock.reset();
    }

    private MvcTestResult login(String email, String password) {
        return api.post("/api/v1/auth/login", Map.of("email", email, "password", password));
    }

    @Test
    void fiveWrongPasswordsLockTheAccountForFifteenMinutesEvenAgainstTheRightPassword() {
        String email = api.registerVerifiedClient("force-brute", "Cible");

        for (int attempt = 1; attempt <= 5; attempt++) {
            assertThat(login(email, WRONG_PASSWORD))
                    .hasStatus(401)
                    .bodyJson()
                    .extractingPath("$.code")
                    .isEqualTo("INVALID_CREDENTIALS");
        }

        // Verrouillé : même le bon mot de passe est refusé, avec le même message
        assertThat(login(email, ApiClient.STRONG_PASSWORD))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("INVALID_CREDENTIALS");
        assertThat(mailer.last("ACCOUNT_LOCKED", email))
                .as("e-mail d'alerte au titulaire")
                .isPresent();
        String userId = jdbcTemplate.queryForObject(
                "SELECT target_id FROM core.audit_logs WHERE action = 'ACCOUNT_LOCKED' ORDER BY id DESC LIMIT 1",
                String.class);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'LOGIN_FAILED' AND actor_id = CAST(? AS uuid)",
                        Integer.class,
                        userId))
                .isEqualTo(6);

        clock.advance(Duration.ofMinutes(15));
        assertThat(login(email, ApiClient.STRONG_PASSWORD)).hasStatusOk();
    }

    @Test
    void aSuccessfulLoginResetsTheCounter() {
        String email = api.registerVerifiedClient("compteur", "Compteur");
        for (int attempt = 1; attempt <= 4; attempt++) {
            assertThat(login(email, WRONG_PASSWORD)).hasStatus(401);
        }
        assertThat(login(email, ApiClient.STRONG_PASSWORD)).hasStatusOk();

        for (int attempt = 1; attempt <= 4; attempt++) {
            assertThat(login(email, WRONG_PASSWORD)).hasStatus(401);
        }
        assertThat(login(email, ApiClient.STRONG_PASSWORD)).hasStatusOk();
    }

    @Test
    void anUnknownAddressGetsExactlyTheSameAnswerAsAWrongPassword() {
        String email = api.registerVerifiedClient("enumeration", "Enumeration");

        MvcTestResult wrongPassword = login(email, WRONG_PASSWORD);
        MvcTestResult unknownAccount = login(ApiClient.uniqueEmail("inconnu"), WRONG_PASSWORD);

        assertThat(unknownAccount).hasStatus(401);
        assertThat(api.body(unknownAccount).get("detail"))
                .isEqualTo(api.body(wrongPassword).get("detail"));
        assertThat(api.body(unknownAccount).get("code"))
                .isEqualTo(api.body(wrongPassword).get("code"));
    }
}
