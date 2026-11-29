package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Mes sessions ouvertes (EXT-102) : chaque connexion est une session, avec son appareil ; la session
 * de ce navigateur est reconnue ; un titulaire ferme celle d'un autre appareil, jamais la sienne en
 * cours ni celle d'un autre compte ; chaque fermeture entre au journal d'audit.
 */
@IntegrationTest
class MySessionsIntegrationTest {

    private static final String CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/142.0 Safari/537.36";
    private static final String FIREFOX = "Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/145.0";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbc;

    private ApiClient api;

    @BeforeEach
    void openClient() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    private String loginFrom(String email, String userAgent) {
        MvcTestResult result = mockMvc.post()
                .uri("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.USER_AGENT, userAgent)
                .content(api.json(Map.of("email", email, "password", ApiClient.STRONG_PASSWORD)))
                .exchange();
        assertThat(result).hasStatusOk();
        return api.body(result).get("accessToken").asString();
    }

    /** La session en cours ou une autre ; le test échoue en la nommant si elle manque. */
    private static JsonNode sessionWhere(JsonNode sessions, boolean isCurrent, String description) {
        return StreamSupport.stream(sessions.spliterator(), false)
                .filter(session -> session.get("isCurrent").asBoolean() == isCurrent)
                .findFirst()
                .orElseThrow(() -> new AssertionError(description + " manque"));
    }

    @Test
    void eachSignInIsASessionWithItsDeviceAndTheHolderClosesAnotherOne() {
        String email = api.registerVerifiedClient("sessions", "Deux appareils");
        String onChrome = loginFrom(email, CHROME);
        String onFirefox = loginFrom(email, FIREFOX);

        JsonNode sessions = api.body(api.get("/api/v1/me/sessions", onChrome));
        assertThat(sessions).hasSize(2);
        JsonNode current = sessionWhere(sessions, true, "la session de ce navigateur");
        JsonNode other = sessionWhere(sessions, false, "la session de l'autre appareil");
        assertThat(current.get("deviceLabel").asString()).contains("Chrome");
        assertThat(other.get("deviceLabel").asString()).contains("Firefox");

        // La session en cours se ferme par « Se déconnecter », pas d'ici
        assertThat(api.delete("/api/v1/me/sessions/" + current.get("id").asString(), onChrome))
                .hasStatus(400);
        assertThat(api.delete("/api/v1/me/sessions/" + other.get("id").asString(), onChrome))
                .hasStatus(204);
        assertThat(api.body(api.get("/api/v1/me/sessions", onChrome))).hasSize(1);
        // Le jeton de rafraîchissement de l'autre appareil ne rouvre plus rien
        assertThat(api.body(api.get("/api/v1/me/sessions", onFirefox)).toString())
                .doesNotContain(other.get("id").asString());
        Integer closed = jdbc.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'SESSION_CLOSED'"
                        + " AND actor_id = (SELECT id FROM core.users WHERE display_name = 'Deux appareils')",
                Integer.class);
        assertThat(closed).isEqualTo(1);
    }

    @Test
    void nobodyClosesTheSessionOfAnotherAccountOrAnUnknownOne() {
        String owner = api.registerVerifiedClient("sessions-a", "Titulaire");
        String intruder = api.registerVerifiedClient("sessions-b", "Intrus");
        String ownerToken = loginFrom(owner, CHROME);
        String intruderToken = loginFrom(intruder, FIREFOX);
        String ownerSession = api.body(api.get("/api/v1/me/sessions", ownerToken))
                .get(0)
                .get("id")
                .asString();

        assertThat(api.delete("/api/v1/me/sessions/" + ownerSession, intruderToken))
                .hasStatus(404);
        assertThat(api.delete("/api/v1/me/sessions/" + UUID.randomUUID(), intruderToken))
                .hasStatus(404);
        assertThat(api.body(api.get("/api/v1/me/sessions", ownerToken))).hasSize(1);
        assertThat(mockMvc.get().uri("/api/v1/me/sessions").exchange()).hasStatus(401);
    }

    @Test
    void allOtherSessionsCloseAtOnceAndOnlyThoseOfTheHolder() {
        String email = api.registerVerifiedClient("sessions-toutes", "Trois appareils");
        String neighbour = api.registerVerifiedClient("sessions-voisin", "Voisin");
        String onChrome = loginFrom(email, CHROME);
        String onFirefox = loginFrom(email, FIREFOX);
        loginFrom(email, FIREFOX);
        String neighbourToken = loginFrom(neighbour, CHROME);

        MvcTestResult closed = api.delete("/api/v1/me/sessions", onChrome);

        assertThat(closed).hasStatusOk();
        assertThat(api.body(closed).get("closed").asInt()).isEqualTo(2);
        JsonNode left = api.body(api.get("/api/v1/me/sessions", onChrome));
        assertThat(left).hasSize(1);
        assertThat(left.get(0).get("isCurrent").asBoolean()).isTrue();
        // Le navigateur Firefox ne voit plus de session à lui ; celle d'un autre compte ne bouge pas
        assertThat(api.body(api.get("/api/v1/me/sessions", onFirefox)))
                .noneMatch(session -> session.get("isCurrent").asBoolean());
        assertThat(api.body(api.get("/api/v1/me/sessions", neighbourToken))).hasSize(1);
        Integer audited = jdbc.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'OTHER_SESSIONS_CLOSED'"
                        + " AND actor_id = (SELECT id FROM core.users WHERE display_name = 'Trois appareils')",
                Integer.class);
        assertThat(audited).isEqualTo(1);
    }
}
