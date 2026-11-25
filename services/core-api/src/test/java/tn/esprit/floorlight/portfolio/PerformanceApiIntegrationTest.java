package tn.esprit.floorlight.portfolio;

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
import tn.esprit.floorlight.support.ScriptedPerformanceCalculator;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Performance d'un portefeuille (UI-05) : 10 000 USD ; 10 Apple achetées à 100 (1 USD de frais),
 * puis 4 vendues à 110 (0,50 de frais). La courbe vient de market-engine (scriptée ici) ; le P&L, des
 * positions.
 */
@IntegrationTest
class PerformanceApiIntegrationTest {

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

    @Autowired
    private ScriptedPerformanceCalculator calculator;

    private ApiClient api;
    private String trader;
    private String portfolioId;

    @BeforeEach
    void tradeApple() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("performance", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        calculator.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Performance", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
        model.thenFill("AAPL", "100", "1.00");
        trade("BUY", "10");
        MarketQuotes.publish(quotes, "AAPL", "110");
        model.thenFill("AAPL", "110", "0.50");
        trade("SELL", "4");
    }

    @AfterEach
    void restore() {
        calculator.reset();
        model.reset();
    }

    private void trade(String side, String quantity) {
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId",
                                portfolioId,
                                "symbol",
                                "AAPL",
                                "side",
                                side,
                                "orderType",
                                "MARKET",
                                "quantity",
                                quantity,
                                "timeInForce",
                                "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private MvcTestResult performance(String token) {
        return api.get("/api/v1/portfolios/" + portfolioId + "/performance", token);
    }

    @Test
    void theJournalIsReplayedIntoTheStateAtTheEndOfTheDay() {
        assertThat(performance(trader)).hasStatusOk();

        // Départ des périodes plus longues que le portefeuille : le capital avant tout ordre (F-PRF-02)
        assertThat(calculator.lastOpeningValue())
                .hasValueSatisfying(opening -> assertThat(opening).isEqualByComparingTo("10000"));
        // 10 000 - 1 000 - 1 + 440 - 0,50 = 9 438,50 ; 10 - 4 = 6 Apple
        assertThat(calculator.lastStates())
                .hasValueSatisfying(states -> assertThat(states).singleElement().satisfies(state -> {
                    assertThat(state.cash()).isEqualByComparingTo("9438.50");
                    assertThat(state.quantities()).containsOnlyKeys("AAPL");
                    assertThat(state.quantities().get("AAPL")).isEqualByComparingTo("6");
                }));
    }

    @Test
    void theCurveTheReturnsAndTheProfitsAreReturned() {
        calculator.thenAnswer(ScriptedPerformanceCalculator.twoDays("USD"));

        JsonNode body = api.body(performance(trader));

        // 10 290,125 arrondi au plus proche pair : 10 290,12
        assertThat(body.get("points").get(1).get("value").asString()).isEqualTo("10290.12");
        assertThat(body.get("benchmark").get("symbol").asString()).isEqualTo("SPX");
        assertThat(body.get("benchmarkPoints").get(1).get("value").asString()).isEqualTo("10200.00");
        JsonNode sinceStart = body.get("returns").get(0);
        assertThat(sinceStart.get("period").asString()).isEqualTo("SINCE_START");
        assertThat(sinceStart.get("portfolioReturn").asDouble()).isEqualTo(0.0290125);
        // 10 290,12 - 10 000,00 : la différence des valeurs affichées, pas celle des valeurs brutes
        assertThat(sinceStart.get("valueChange").asString()).isEqualTo("290.12");
        assertThat(sinceStart.get("benchmarkReturn").asDouble()).isEqualTo(0.02);
        assertThat(sinceStart.get("isSinceStart").asBoolean()).isTrue();
        // Réalisé : 440 - 0,50 - 1 001 x 4 / 10 = 439,50 - 400,40 = 39,10
        assertThat(body.get("realizedPnl").asString()).isEqualTo("39.10");
        // Latent : 6 x 110 - (1 001 - 400,40) = 660 - 600,60 = 59,40
        assertThat(body.get("unrealizedPnl").asString()).isEqualTo("59.40");
        assertThat(body.get("isUnrealizedComplete").asBoolean()).isTrue();
        assertThat(body.get("hasSyntheticHistory").asBoolean()).isTrue();
    }

    @Test
    void theCurveIsAskedOnceTheDatabaseConnectionIsReleased() {
        assertThat(performance(trader)).hasStatusOk();

        // AUD-21 : l'appel à market-engine dure des secondes sous charge ; une connexion tenue pendant
        // ce temps épuisait le pool (10) et faisait répondre 500 aux autres pages
        assertThat(calculator.lastStates()).isPresent();
        assertThat(calculator.wasAskedInATransaction()).isFalse();
    }

    @Test
    void aResetStartsAFreshPerformance() {
        assertThat(api.post("/api/v1/portfolios/" + portfolioId + "/reset", Map.of(), trader))
                .hasStatusOk();

        JsonNode body = api.body(performance(trader));

        assertThat(calculator.lastStates())
                .hasValueSatisfying(states -> assertThat(states).singleElement().satisfies(state -> {
                    assertThat(state.cash()).isEqualByComparingTo("10000");
                    assertThat(state.quantities()).isEmpty();
                }));
        assertThat(body.get("realizedPnl").asString()).isEqualTo("0.00");
        assertThat(body.get("unrealizedPnl").asString()).isEqualTo("0.00");
    }

    @Test
    void withoutMarketEngineTheRefusalIsExplained() {
        calculator.setUnavailable(true);

        MvcTestResult result = performance(trader);

        assertThat(result).hasStatus(503);
        assertThat(api.body(result).get("code").asString()).isEqualTo("PERFORMANCE_UNAVAILABLE");
    }

    @Test
    void anotherClientsPortfolioIsNotFound() {
        String stranger = api.login(api.registerVerifiedClient("envieux", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        MvcTestResult result = performance(stranger);

        assertThat(result).hasStatus(404);
        assertThat(api.body(result).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
    }
}
