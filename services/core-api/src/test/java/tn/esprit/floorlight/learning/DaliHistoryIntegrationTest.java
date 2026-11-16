package tn.esprit.floorlight.learning;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * L'historique des conversations avec Dali (EXT-116, ADR-082), sur la vraie base : une conversation
 * se poursuit, se relit, se renomme et se supprime ; personne d'autre ne la lit ; la base ne garde
 * aucun texte lisible ; l'export la contient et l'effacement du compte l'emporte ; l'administration
 * ne voit que des compteurs.
 */
@IntegrationTest
class DaliHistoryIntegrationTest {

    private static final String ASK = "/api/v1/dali/questions";
    private static final String CONVERSATIONS = "/api/v1/dali/conversations";
    private static final String FIRST_QUESTION = "C'est quoi un stop-loss ?";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private String client;

    @BeforeEach
    void signIn() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        client = api.login(api.registerVerifiedClient("historique", "Élève"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private JsonNode ask(String question, String conversationId, String token) {
        Map<String, Object> body = new HashMap<>();
        body.put("question", question);
        if (conversationId != null) {
            body.put("conversationId", conversationId);
        }
        return api.body(api.post(ASK, body, token));
    }

    @Test
    void aConversationContinuesAndIsReadBackAsItWasAnswered() {
        JsonNode first = ask(FIRST_QUESTION, null, client);
        String conversationId = first.get("conversationId").asString();
        JsonNode second = ask("Et un take-profit ?", conversationId, client);

        assertThat(second.get("conversationId").asString()).isEqualTo(conversationId);
        JsonNode list = api.body(api.get(CONVERSATIONS, client));
        assertThat(list).hasSize(1);
        assertThat(list.get(0).get("title").asString()).isEqualTo(FIRST_QUESTION);
        assertThat(list.get(0).get("exchangeCount").asLong()).isEqualTo(2);

        JsonNode opened = api.body(api.get(CONVERSATIONS + "/" + conversationId, client));
        JsonNode exchanges = opened.get("exchanges");
        assertThat(exchanges).hasSize(2);
        assertThat(exchanges.get(0).get("question").asString()).isEqualTo(FIRST_QUESTION);
        assertThat(exchanges.get(0).get("answer").get("message").asString())
                .isEqualTo(first.get("message").asString());
        assertThat(exchanges.get(1).get("position").asInt()).isEqualTo(2);
    }

    @Test
    void nobodyElseReadsRenamesOrDeletesIt() {
        String conversationId =
                ask(FIRST_QUESTION, null, client).get("conversationId").asString();
        String other = api.login(api.registerVerifiedClient("autre", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String admin = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        String path = CONVERSATIONS + "/" + conversationId;

        for (String stranger : List.of(other, admin)) {
            assertThat(api.get(path, stranger)).hasStatus(404);
            assertThat(api.patch(path, Map.of("title", "Volé"), stranger)).hasStatus(404);
            assertThat(api.delete(path, stranger)).hasStatus(404);
            // Le compte administrateur de démonstration est partagé entre les tests : on vérifie que
            // cette conversation n'est pas dans sa liste, pas que sa liste est vide
            assertThat(api.body(api.get(CONVERSATIONS, stranger)).toString()).doesNotContain(conversationId);
        }
        // Poursuivre la conversation d'un autre : introuvable aussi
        assertThat(api.post(ASK, Map.of("question", "et ensuite ?", "conversationId", conversationId), other))
                .hasStatus(404);
        // L'administration : des compteurs, jamais un titre
        JsonNode usage = api.body(api.get("/api/v1/admin/statistics/dali", admin));
        assertThat(usage.get("conversationCount").asLong()).isPositive();
        assertThat(usage.toString()).doesNotContain("stop-loss");
        assertThat(api.get("/api/v1/admin/statistics/dali", other)).hasStatus(403);
    }

    @Test
    void itIsRenamedThenDeleted() {
        String conversationId =
                ask(FIRST_QUESTION, null, client).get("conversationId").asString();
        String path = CONVERSATIONS + "/" + conversationId;

        JsonNode renamed = api.body(api.patch(path, Map.of("title", "  Mes   ordres  "), client));
        assertThat(renamed.get("title").asString()).isEqualTo("Mes ordres");
        assertThat(api.patch(path, Map.of("title", " "), client)).hasStatus(400);

        assertThat(api.delete(path, client)).hasStatus(204);
        assertThat(api.get(path, client)).hasStatus(404);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.dali_exchanges WHERE conversation_id = CAST(? AS uuid)",
                        Integer.class,
                        conversationId))
                .isZero();
    }

    @Test
    void theDatabaseKeepsNoReadableText() {
        String conversationId =
                ask(FIRST_QUESTION, null, client).get("conversationId").asString();

        byte[] title = jdbcTemplate.queryForObject(
                "SELECT title FROM core.dali_conversations WHERE id = CAST(? AS uuid)", byte[].class, conversationId);
        byte[] question = jdbcTemplate.queryForObject(
                "SELECT question FROM core.dali_exchanges WHERE conversation_id = CAST(? AS uuid)",
                byte[].class,
                conversationId);
        assertThat(new String(title, StandardCharsets.ISO_8859_1)).doesNotContain("stop-loss");
        assertThat(new String(question, StandardCharsets.ISO_8859_1)).doesNotContain("stop-loss");
    }

    @Test
    void theExportContainsItAndDeletingTheAccountErasesIt() {
        String email = api.registerVerifiedClient("export-dali", "Export");
        String token = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        String conversationId =
                ask(FIRST_QUESTION, null, token).get("conversationId").asString();

        JsonNode exported = api.body(api.get("/api/v1/me/export", token)).get("dali");
        assertThat(exported).hasSize(1);
        assertThat(exported.get(0).get("title").asString()).isEqualTo(FIRST_QUESTION);
        assertThat(exported.get(0)
                        .get("exchanges")
                        .get(0)
                        .get("answer")
                        .get("kind")
                        .asString())
                .isNotBlank();

        assertThat(api.post("/api/v1/me/deletion", Map.of("password", ApiClient.STRONG_PASSWORD), token))
                .hasStatus(204);
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.dali_conversations WHERE id = CAST(? AS uuid)",
                        Integer.class,
                        conversationId))
                .isZero();
    }
}
