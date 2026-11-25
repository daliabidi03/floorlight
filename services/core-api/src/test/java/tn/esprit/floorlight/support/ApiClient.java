package tn.esprit.floorlight.support;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.servlet.http.Cookie;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Appels HTTP de core-api dans les tests d'intégration : inscription, connexion, requêtes avec jeton.
 * Chaque test utilise des e-mails uniques ({@link #uniqueEmail}) car la base est partagée.
 */
public class ApiClient {

    public static final String REFRESH_COOKIE = "floorlight_refresh";
    public static final String STRONG_PASSWORD = "les cours montent au printemps";

    private final MockMvcTester mockMvc;
    private final JsonMapper jsonMapper;
    private final RecordingIdentityMailer mailer;

    public ApiClient(MockMvcTester mockMvc, JsonMapper jsonMapper, RecordingIdentityMailer mailer) {
        this.mockMvc = mockMvc;
        this.jsonMapper = jsonMapper;
        this.mailer = mailer;
    }

    /** Session ouverte : jeton d'accès et valeur du cookie de rafraîchissement. */
    public record Session(String accessToken, String refreshToken) {}

    /**
     * Une adresse unique de client de scénario : domaine réservé à la documentation (RFC 2606), qui
     * ne reçoit aucun courrier. Pas en « .test », réservé aux comptes des parcours automatiques,
     * retirés des « Clients réels » (AUD-28).
     */
    public static String uniqueEmail(String prefix) {
        return prefix + "-" + UUID.randomUUID() + "@clients.example.com";
    }

    /** Une adresse unique comme celles des parcours automatiques (apps/web/e2e) : domaine « .test ». */
    public static String uniqueJourneyEmail(String prefix) {
        return prefix + "-" + UUID.randomUUID() + "@floorlight.test";
    }

    public MvcTestResult post(String uri, Object body) {
        return mockMvc.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json(body))
                .exchange();
    }

    public MvcTestResult post(String uri, Object body, String accessToken) {
        return mockMvc.post()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json(body))
                .exchange();
    }

    public MvcTestResult put(String uri, Object body, String accessToken) {
        return mockMvc.put()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json(body))
                .exchange();
    }

    public MvcTestResult post(String uri, Object body, String accessToken, String header, String value) {
        return mockMvc.post()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .header(header, value)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json(body))
                .exchange();
    }

    public MvcTestResult patch(String uri, Object body, String accessToken) {
        return mockMvc.patch()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(json(body))
                .exchange();
    }

    public MvcTestResult delete(String uri, String accessToken) {
        return mockMvc.delete()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .exchange();
    }

    public MvcTestResult get(String uri, String accessToken) {
        return mockMvc.get()
                .uri(uri)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken)
                .exchange();
    }

    public MvcTestResult refresh(String refreshToken) {
        return mockMvc.post()
                .uri("/api/v1/auth/refresh")
                .cookie(new Cookie(REFRESH_COOKIE, refreshToken))
                .exchange();
    }

    /** Inscrit un client et confirme son e-mail avec le lien reçu. Renvoie l'e-mail utilisé. */
    public String registerVerifiedClient(String prefix, String displayName) {
        return registerVerifiedClientAt(uniqueEmail(prefix), displayName);
    }

    /** Inscrit un client à cette adresse et confirme son e-mail. Renvoie l'e-mail utilisé. */
    public String registerVerifiedClientAt(String email, String displayName) {
        assertThat(post(
                        "/api/v1/auth/register",
                        Map.of("email", email, "displayName", displayName, "password", STRONG_PASSWORD)))
                .hasStatus(202);
        String token = mailer.last("EMAIL_VERIFICATION", email).orElseThrow().token();
        assertThat(post("/api/v1/auth/email-verification", Map.of("token", token)))
                .hasStatus(204);
        return email;
    }

    public Session login(String email, String password) {
        MvcTestResult result = post("/api/v1/auth/login", Map.of("email", email, "password", password));
        assertThat(result).hasStatusOk();
        return new Session(body(result).get("accessToken").asString(), refreshCookieOf(result));
    }

    public static String refreshCookieOf(MvcTestResult result) {
        Cookie cookie = result.getResponse().getCookie(REFRESH_COOKIE);
        assertThat(cookie).as("cookie de rafraîchissement").isNotNull();
        return cookie.getValue();
    }

    public JsonNode body(MvcTestResult result) {
        return jsonMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    public String json(Object body) {
        return jsonMapper.writeValueAsString(body);
    }
}
