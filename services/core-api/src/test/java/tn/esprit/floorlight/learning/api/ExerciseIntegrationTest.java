package tn.esprit.floorlight.learning.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Exercices pratiques sur une vraie base (FOR-03, ADR-023 D11) : l'élève agit dans le simulateur
 * (ordre, protection), puis l'exercice est corrigé sur l'état réel de son compte, avec son explication.
 */
@IntegrationTest
class ExerciseIntegrationTest {

    private static final String SYMBOL = "MSFT";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private QuoteCache quotes;

    @Autowired
    private ScriptedExecutionModel model;

    private ApiClient api;
    private String learner;
    private String portfolioId;

    @BeforeEach
    void openALearnerWithADollarPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        learner = api.login(api.registerVerifiedClient("exercices", "Élève"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, SYMBOL, "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Exercices", "referenceCurrency", "USD", "initialCapital", "10000"),
                        learner))
                .get("id")
                .asString();
    }

    @AfterEach
    void restoreTheModel() {
        model.reset();
    }

    private void buyAtMarket(String quantity) {
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId",
                                portfolioId,
                                "symbol",
                                SYMBOL,
                                "side",
                                "BUY",
                                "orderType",
                                "MARKET",
                                "quantity",
                                quantity,
                                "timeInForce",
                                "GTC"),
                        learner,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private JsonNode check(String code) {
        MvcTestResult result = api.post("/api/v1/exercises/" + code + "/checks", Map.of(), learner);
        assertThat(result).hasStatus(201);
        return api.body(result);
    }

    @Test
    void aLessonListsItsExercisesNotYetDone() {
        JsonNode exercises = api.body(api.get("/api/v1/lessons/passer-son-premier-ordre/exercises", learner));

        assertThat(exercises.size()).isEqualTo(2);
        assertThat(exercises.get(0).get("code").asString()).isEqualTo("premier-achat-au-marche");
        assertThat(exercises.get(0).get("isPassed").asBoolean()).isFalse();
        assertThat(exercises.get(0).get("lastCheck").isNull()).isTrue();
        assertThat(exercises.get(0).get("simulatorLink").get("path").asString()).isEqualTo("/trade?symbol=KO");
    }

    @Test
    void theFirstMarketBuyIsGradedOnTheRealAccount() {
        JsonNode before = check("premier-achat-au-marche");
        assertThat(before.get("isPassed").asBoolean()).isFalse();
        assertThat(before.get("explanation").asString()).contains("Aucun achat au marché");

        buyAtMarket("10");
        JsonNode after = check("premier-achat-au-marche");

        assertThat(after.get("isPassed").asBoolean()).isTrue();
        assertThat(after.get("explanation").asString()).contains("10 MSFT");
        JsonNode listed = api.body(api.get("/api/v1/lessons/passer-son-premier-ordre/exercises", learner))
                .get(0);
        assertThat(listed.get("isPassed").asBoolean()).isTrue();
        assertThat(listed.get("lastCheck").get("isPassed").asBoolean()).isTrue();
    }

    @Test
    void aStopLossFivePercentBelowTheAveragePricePasses() {
        buyAtMarket("10");
        assertThat(api.put(
                        "/api/v1/protections",
                        Map.of("portfolioId", portfolioId, "symbol", SYMBOL, "stopLossPrice", "95"),
                        learner))
                .hasStatusOk();

        JsonNode result = check("stop-loss-a-5");

        assertThat(result.get("isPassed").asBoolean()).isTrue();
        assertThat(result.get("explanation").asString()).contains("5,0 % sous votre prix moyen d'achat");
    }

    @Test
    void aPassedExerciseCountsInTheProgressAndTheExport() {
        buyAtMarket("1");
        check("detenir-une-action");

        JsonNode progress = api.body(api.get("/api/v1/me/learning-progress", learner));
        JsonNode beginner = progress.get("courses").get(0);
        assertThat(beginner.get("exerciseCount").asInt()).isEqualTo(7);
        assertThat(beginner.get("exercisesPassed").asInt()).isEqualTo(1);
        JsonNode exerciseEntry = progress.get("activity").get(0);
        assertThat(exerciseEntry.get("kind").asString()).isEqualTo("EXERCISE");
        assertThat(exerciseEntry.get("exerciseTitle").asString()).isEqualTo("Détenir une action");

        JsonNode exported =
                api.body(api.get("/api/v1/me/export", learner)).get("academie").get("exerciseChecks");
        assertThat(exported.get(0).get("exercise").asString()).isEqualTo("detenir-une-action");
    }

    @Test
    void anUnknownExerciseIsANotFoundProblem() {
        MvcTestResult result = api.post("/api/v1/exercises/exercice-inconnu/checks", Map.of(), learner);

        assertThat(result).hasStatus(404);
        assertThat(api.body(result).get("code").asString()).isEqualTo("EXERCISE_NOT_FOUND");
    }
}
