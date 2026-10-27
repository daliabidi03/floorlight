package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/** Données sensibles (SEC-03, SEC-05) : chiffrées en base, jamais dans les journaux. */
@IntegrationTest
@ExtendWith(OutputCaptureExtension.class)
class SensitiveDataIntegrationTest {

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
    void theEmailIsEncryptedAndThePasswordHashedWithArgon2id() {
        String email = api.registerVerifiedClient("chiffrement", "Chiffrement");

        Map<String, Object> row =
                jdbcTemplate.queryForMap("SELECT u.email_encrypted, u.email_lookup, u.password_hash FROM core.users u"
                        + " WHERE u.display_name = 'Chiffrement' ORDER BY u.created_at DESC LIMIT 1");

        String storedEmail = new String((byte[]) row.get("email_encrypted"), StandardCharsets.ISO_8859_1);
        assertThat(storedEmail).doesNotContain(email).doesNotContain("chiffrement");
        assertThat((String) row.get("email_lookup")).matches("[0-9a-f]{64}").doesNotContain("chiffrement");
        assertThat((String) row.get("password_hash"))
                .startsWith("$argon2id$")
                .doesNotContain(ApiClient.STRONG_PASSWORD);
    }

    @Test
    void tokensAreStoredOnlyAsHashes() {
        String email = api.registerVerifiedClient("jetons", "Jetons");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.refresh_tokens WHERE token_hash = ?",
                        Integer.class,
                        session.refreshToken()))
                .isZero();
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.verification_tokens WHERE token_hash = ?",
                        Integer.class,
                        mailer.last("EMAIL_VERIFICATION", email).orElseThrow().token()))
                .isZero();
    }

    @Test
    void noPersonalDataNorSecretAppearsInTheLogs(CapturedOutput output) {
        String email = api.registerVerifiedClient("journaux", "Journaux");
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        api.post("/api/v1/auth/login", Map.of("email", email, "password", "mauvais mot de passe saisi"));
        api.post("/api/v1/auth/password-reset/request", Map.of("email", email));
        api.get("/api/v1/me", session.accessToken());

        assertThat(output.getAll())
                .contains("requête traitée")
                .doesNotContain(email)
                .doesNotContain(ApiClient.STRONG_PASSWORD)
                .doesNotContain("mauvais mot de passe saisi")
                .doesNotContain(session.accessToken())
                .doesNotContain(session.refreshToken());
    }

    @Test
    void theAuditLogContainsNoPersonalData() {
        String email = api.registerVerifiedClient("audit-rgpd", "Audit RGPD");
        api.login(email, ApiClient.STRONG_PASSWORD);

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE details::text LIKE ? OR target_id LIKE ?",
                        Integer.class,
                        "%" + email + "%",
                        "%" + email + "%"))
                .isZero();
    }
}
