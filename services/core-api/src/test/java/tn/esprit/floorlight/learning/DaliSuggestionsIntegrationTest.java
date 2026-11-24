package tn.esprit.floorlight.learning;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.learning.application.DaliSuggestionsService;
import tn.esprit.floorlight.learning.domain.DaliSuggestions;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les questions que Dali propose (EXT-119) : trois par page, et chacune a sa réponse dans les
 * contenus du site, avec le moteur seul (sans modèle) : aucune suggestion ne mène à « je ne sais
 * pas » ni à « précisez ».
 */
@IntegrationTest
class DaliSuggestionsIntegrationTest {

    private static final Set<String> UNANSWERED = Set.of("UNKNOWN", "CLARIFY", "RESTRICTED");

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DaliSuggestionsService suggestions;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private String client;

    @BeforeEach
    void signIn() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        client = api.login(api.registerVerifiedClient("suggestions", "Élève"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    /**
     * Les questions d'une page sont lues par qui ouvre cette page : le stress testing et
     * l'actuariat sont fermés à un client, qui n'y voit donc jamais leurs suggestions.
     * L'administrateur ouvre toutes les pages.
     */
    private String everyPageReader() {
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        return api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    @Test
    void eachPageHasThreeQuestionsAndAnAddressTakesItsPatternsOnes() {
        DaliSuggestions all = suggestions.all();
        assertThat(all.defaults()).hasSize(DaliSuggestions.COUNT);
        all.pages().forEach((page, questions) -> assertThat(questions).as(page).hasSize(DaliSuggestions.COUNT));

        JsonNode instrument = api.body(api.get("/api/v1/dali/suggestions?page=/markets/KO", client));
        assertThat(instrument.get("questions").get(1).asString()).isEqualTo("C'est quoi le RSI ?");
        JsonNode elsewhere = api.body(api.get("/api/v1/dali/suggestions?page=/nulle-part", client));
        assertThat(elsewhere.get("questions").get(0).asString()).isEqualTo("À quoi sert cette page ?");
    }

    /**
     * AUD-25 : la réponse dit chez qui part une question avant la première ; sans modèle configuré
     * (le cas des tests), le moteur du site répond seul et le champ est présent, nul.
     */
    @Test
    void theSuggestionsSayWhereAQuestionGoesAndNothingLeavesWithoutAModel() {
        JsonNode reply = api.body(api.get("/api/v1/dali/suggestions?page=/dashboard", client));

        assertThat(reply.has("writer")).isTrue();
        assertThat(reply.get("writer").isNull()).isTrue();
        assertThat(suggestions.writerProvider()).isEmpty();
    }

    @Test
    void everySuggestedQuestionIsAnsweredFromTheSiteContents() {
        DaliSuggestions all = suggestions.all();
        String reader = everyPageReader();
        List<String> unanswered = new ArrayList<>();
        Map<String, List<String>> asked = new java.util.LinkedHashMap<>(all.pages());
        asked.put("/dashboard#defaut", all.defaults());
        asked.forEach((page, questions) -> {
            String opened = page.replace("#defaut", "").replace(":symbol", "KO").replace(":slug", "la-var");
            for (String question : questions) {
                JsonNode reply = api.body(
                        api.post("/api/v1/dali/questions", Map.of("question", question, "page", opened), reader));
                if (UNANSWERED.contains(reply.get("kind").asString())) {
                    unanswered.add(
                            page + " : " + question + " → " + reply.get("kind").asString());
                }
            }
        });
        assertThat(unanswered).isEmpty();
    }
}
