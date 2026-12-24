package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.ApiClient.Session;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Exception à SEC-01 / EXT-52 : site sans messagerie, réglage explicite. */
@SpringBootTest(
        properties = {
            "floorlight.identity.accounts-without-mail=true",
            "floorlight.reports.schedule=-",
            "floorlight.live-strategies.schedule=-"
        })
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class AccountsWithoutMailIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbc;

    @Test
    void aVisitorSignsInAtOnceAsATraderWhateverRoleTheRequestAsksFor() {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        String email = ApiClient.uniqueEmail("sans-messagerie");

        MvcTestResult registration = api.post(
                "/api/v1/auth/register",
                Map.of(
                        "email",
                        email,
                        "displayName",
                        "Visiteur",
                        "password",
                        ApiClient.STRONG_PASSWORD,
                        "roles",
                        List.of("ADMIN")));

        assertThat(registration).hasStatus(202);
        assertThat(api.body(registration).get("isConfirmationRequired").asBoolean())
                .isFalse();
        assertThat(mailer.sentTo(email)).isEmpty();
        Session session = api.login(email, ApiClient.STRONG_PASSWORD);
        JsonNode profile = api.body(api.get("/api/v1/me", session.accessToken()));
        assertThat(profile.get("roles").toString()).isEqualTo("[\"TRADER\"]");
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.users WHERE id = ?::uuid AND is_email_unconfirmed",
                        Integer.class,
                        profile.get("id").asString()))
                .isEqualTo(1);
    }
}
