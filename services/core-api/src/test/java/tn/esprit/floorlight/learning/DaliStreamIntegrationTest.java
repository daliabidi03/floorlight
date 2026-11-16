package tn.esprit.floorlight.learning;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Dali au fur et à mesure (EXT-117) : le flux dit d'abord qu'il cherche, puis rend la réponse
 * vérifiée, gardée dans la conversation ; une conversation d'un autre compte reste introuvable.
 */
@IntegrationTest
class DaliStreamIntegrationTest {

    private static final String STREAM = "/api/v1/dali/questions/stream";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;
    private String client;

    @BeforeEach
    void signIn() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        client = api.login(api.registerVerifiedClient("flux", "Élève"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private MvcTestResult stream(Map<String, Object> body, String token) {
        return mockMvc.post()
                .uri(STREAM)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.TEXT_EVENT_STREAM)
                .content(api.json(body))
                .exchange();
    }

    private static String eventsOf(MvcTestResult result) throws Exception {
        return result.getResponse().getContentAsString(StandardCharsets.UTF_8);
    }

    @Test
    void itSaysItIsSearchingThenGivesTheCheckedAnswerKeptInTheConversation() throws Exception {
        MvcTestResult result = stream(Map.of("question", "C'est quoi un stop-loss ?"), client);

        assertThat(result).hasStatusOk();
        assertThat(result.getResponse().getHeader("X-Accel-Buffering")).isEqualTo("no");
        String events = eventsOf(result);
        assertThat(events).contains("event:progress").contains("\"stage\":\"SEARCHING\"");
        assertThat(events.indexOf("event:progress")).isLessThan(events.indexOf("event:answer"));
        assertThat(events).contains("\"kind\":\"ANSWER\"").contains("\"conversationId\":\"");
        assertThat(api.body(api.get("/api/v1/dali/conversations", client))).hasSize(1);
    }

    @Test
    void anotherAccountsConversationIsAProblemEventNotAnAnswer() throws Exception {
        String conversationId = api.body(
                        api.post("/api/v1/dali/questions", Map.of("question", "C'est quoi la VaR ?"), client))
                .get("conversationId")
                .asString();
        String other = api.login(api.registerVerifiedClient("autre-flux", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        String events = eventsOf(stream(Map.of("question", "et ensuite ?", "conversationId", conversationId), other));

        assertThat(events)
                .contains("event:problem")
                .contains("CONVERSATION_NOT_FOUND")
                .doesNotContain("event:answer");
    }

    @Test
    void anInvalidQuestionIsRefusedBeforeTheStreamOpens() {
        assertThat(stream(Map.of("question", " "), client)).hasStatus(400);
    }
}
