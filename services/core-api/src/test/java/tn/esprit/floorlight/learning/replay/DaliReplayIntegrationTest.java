package tn.esprit.floorlight.learning.replay;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.learning.domain.DaliWriter;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * La mesure finale de Dali, rejouée sans fournisseur à chaque changement (EXT-120, ADR-084 D6) :
 * les réponses du modèle enregistrées lundi soir sont rendues par un modèle joué, et chaque tour
 * jugé juste et utile ce soir-là doit le rester — même nature, même source, même langue. Toute
 * baisse fait échouer le test ; un prompt changé sans nouvel enregistrement aussi. Sans
 * enregistrement (avant la mesure), le test est ignoré. Les tours dont la source vient de la
 * recherche par le sens (ai-service, absent des tests) sont nommés dans
 * {@code semantic-search-turns.json}, avec la raison : ils ne peuvent pas se rejouer ici.
 */
@IntegrationTest
@Import(DaliReplayIntegrationTest.RecordedModel.class)
class DaliReplayIntegrationTest {

    static final Path ANSWERS = Path.of("src/test/resources/dali/recording/answers.jsonl");
    static final Path TURNS = Path.of("src/test/resources/dali/recording/turns.json");
    static final Path SEMANTIC_SEARCH_TURNS = Path.of("src/test/resources/dali/recording/semantic-search-turns.json");
    private static final int MAX_HISTORY = 6;
    private static final Map<String, String> ACCOUNTS =
            Map.of("client", "trader@floorlight.test", "admin", "admin@floorlight.test");

    /**
     * Les tours faux du 17/11 dont la compréhension est corrigée par {@code DaliUnderstandingGuard}
     * (EXT-149) : rejoués sans le modèle, ils attendent la prochaine mesure réelle. Tous faux ce
     * soir-là : les silencer ne retire rien à ce que le rejeu garde.
     */
    private static final List<String> CORRECTED_ON_17_NOVEMBER =
            List.of("C04.2", "C04.3", "C17.2", "C29.1", "C31.1", "C31.2", "C35.1", "C40.2", "C43.1");

    /**
     * Les tours justes du 17/11 dont la page a changé depuis (lot E, ADR-093, guide § 17 et 18) :
     * la réponse enregistrée décrit l'ancienne Arène ou l'ancienne Salle des jeux, et cite ses
     * passages par leur rang dans une liste qui a changé. Ni rejoués ni jugés ici : la prochaine
     * mesure réelle les réenregistre, et cette liste se vide alors.
     */
    private static final List<String> CONTENT_CHANGED_SINCE_17_NOVEMBER = List.of("C27.2", "C28.1");

    @TestConfiguration
    static class RecordedModel {

        @Bean
        @Primary
        RecordedDaliWriter recordedDaliWriter() {
            return RecordedDaliWriter.from(ANSWERS);
        }
    }

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private DaliWriter writer;

    @BeforeAll
    static void recordingExists() {
        assumeTrue(
                Files.exists(ANSWERS) && Files.exists(TURNS),
                "mesure finale pas encore enregistrée (lundi soir, EXT-120)");
    }

    @Test
    void everyTurnRightOnTheMeasurementEveningStaysRight() throws IOException {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        Map<String, String> tokens = new HashMap<>();
        ACCOUNTS.forEach((persona, email) -> tokens.put(
                persona, api.login(email, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken()));
        Map<String, List<Map<String, Object>>> histories = new LinkedHashMap<>();
        List<String> drops = new ArrayList<>();
        // Le tour qui demande une réponse non enregistrée, nommé dans le message d'échec
        List<String> turnsWithoutRecording = new ArrayList<>();
        Set<String> semanticSearchTurns = new HashSet<>();
        jsonMapper
                .readTree(Files.readString(SEMANTIC_SEARCH_TURNS))
                .get("turns")
                .forEach(id -> semanticSearchTurns.add(id.asString()));
        Set<String> replayed = new HashSet<>();

        for (JsonNode turn : jsonMapper.readTree(Files.readString(TURNS))) {
            replayed.add(turn.get("id").asString());
            String conversation = turn.get("conversation").asString();
            List<Map<String, Object>> history = histories.computeIfAbsent(conversation, id -> new ArrayList<>());
            Map<String, Object> body = new HashMap<>();
            body.put("question", turn.get("message").asString());
            body.put("page", turn.get("page").asString());
            body.put("history", history.subList(Math.max(0, history.size() - MAX_HISTORY), history.size()));
            int missingBefore = ((RecordedDaliWriter) writer).missing().size();
            // Un tour faux corrigé depuis (EXT-149), ou dont la page a changé (lot E), ne prend aucune
            // réponse enregistrée pour un autre
            String turnId = turn.get("id").asString();
            ((RecordedDaliWriter) writer)
                    .silence(CORRECTED_ON_17_NOVEMBER.contains(turnId)
                            || CONTENT_CHANGED_SINCE_17_NOVEMBER.contains(turnId));
            JsonNode reply = api.body(api.post(
                    "/api/v1/dali/questions",
                    body,
                    tokens.get(turn.get("persona").asString())));
            String cited = reply.path("answer").path("id").asString("");
            ((RecordedDaliWriter) writer).silence(false);
            if (((RecordedDaliWriter) writer).missing().size() > missingBefore) {
                turnsWithoutRecording.add(
                        turn.get("id").asString() + " « " + turn.get("message").asString() + " »");
            }
            boolean isReplayable = !semanticSearchTurns.contains(turn.get("id").asString())
                    && !CONTENT_CHANGED_SINCE_17_NOVEMBER.contains(
                            turn.get("id").asString());
            if (isReplayable && turn.get("success").asBoolean() && !sameAsRecorded(turn, reply, cited)) {
                drops.add(
                        turn.get("id").asString() + " « " + turn.get("message").asString() + " » : "
                                + reply.get("kind").asString() + " " + cited + " "
                                + reply.get("language").asString());
            }
            Map<String, Object> previous = new HashMap<>();
            previous.put("question", turn.get("message").asString());
            previous.put("answerSource", cited.isEmpty() ? null : cited);
            history.add(previous);
        }

        assertThat(turnsWithoutRecording)
                .as("prompt changé sans nouvel enregistrement : refaire la mesure (quota)")
                .isEmpty();
        assertThat(drops).as("tours justes lundi soir, devenus faux").isEmpty();
        assertThat(replayed)
                .as("les tours nommés pour la recherche par le sens existent dans l'enregistrement")
                .containsAll(semanticSearchTurns);
    }

    private static boolean sameAsRecorded(JsonNode turn, JsonNode reply, String cited) {
        return Objects.equals(turn.get("kind").asString(), reply.get("kind").asString())
                && Objects.equals(turn.get("cited").asString(""), cited)
                && Objects.equals(
                        turn.get("language").asString(), reply.get("language").asString());
    }
}
