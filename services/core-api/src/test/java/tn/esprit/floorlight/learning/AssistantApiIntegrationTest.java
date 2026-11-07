package tn.esprit.floorlight.learning;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** L'assistant pédagogique sur le vrai glossaire (EXT-09). */
@IntegrationTest
class AssistantApiIntegrationTest {

    private static final String ROUTE = "/api/v1/academy/assistant";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;
    private String learner;

    @BeforeEach
    void signIn() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        learner = api.login(api.registerVerifiedClient("assistant", "Élève"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private JsonNode ask(String question) {
        return api.body(api.post(ROUTE + "/questions", Map.of("question", question), learner));
    }

    @Test
    void theAssistantIsOnByDefault() {
        assertThat(api.body(api.get(ROUTE, learner)).get("isEnabled").asBoolean())
                .isTrue();
    }

    @Test
    void aGlossaryWordIsAnsweredFromTheGlossaryWithItsExample() {
        JsonNode answer = ask("C'est quoi un stop-loss ?").get("answer");

        assertThat(answer.get("code").asString()).isEqualTo("stop-loss");
        assertThat(answer.get("definition").asString()).isNotBlank();
        assertThat(answer.get("example").asString()).containsPattern("\\d");
    }

    @Test
    void theAssistantSaysWhenItDoesNotKnow() {
        JsonNode reply = ask("Quelle est la capitale de la France ?");

        assertThat(reply.get("answer").isNull()).isTrue();
        assertThat(reply.get("related")).isEmpty();
    }

    @Test
    void anEmptyQuestionIsRefused() {
        assertThat(api.post(ROUTE + "/questions", Map.of("question", " "), learner))
                .hasStatus(400);
    }
}
