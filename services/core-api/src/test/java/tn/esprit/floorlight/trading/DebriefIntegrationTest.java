package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;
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

/** Le coach de débriefing (EXT-03) : un portefeuille en dollars, Apple achetée à 100, vendue à 110. */
@IntegrationTest
class DebriefIntegrationTest {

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
    private String trader;
    private String portfolio;

    @BeforeEach
    void openPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("coach", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolio = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Coach", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    private void trade(String side, String quantity) {
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId",
                                portfolio,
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

    private JsonNode debrief() {
        MvcTestResult result = api.get("/api/v1/portfolios/" + portfolio + "/debrief", trader);
        assertThat(result).hasStatusOk();
        return api.body(result);
    }

    @Test
    void anOpenPositionHasNothingToDebriefYet() {
        trade("BUY", "10");

        JsonNode debrief = debrief();

        assertThat(debrief.get("positions").size()).isZero();
        assertThat(debrief.get("habits").get("reviewedPositions").asInt()).isZero();
    }

    @Test
    void aClosedPositionIsToldWithItsExecutionsFeesAndExit() {
        model.thenFill("AAPL", "100", "1.00");
        model.thenFill("AAPL", "100", "1.00");
        model.thenFill("AAPL", "110", "2.00");
        trade("BUY", "6");
        trade("BUY", "4");
        MarketQuotes.publish(quotes, "AAPL", "110");
        trade("SELL", "10");

        JsonNode debrief = debrief();

        JsonNode position = debrief.get("positions").get(0);
        assertThat(debrief.get("positions").size()).isEqualTo(1);
        assertThat(position.get("symbol").asString()).isEqualTo("AAPL");
        assertThat(new BigDecimal(position.get("quantity").asString())).isEqualByComparingTo("10");
        assertThat(new BigDecimal(position.get("entryPrice").asString())).isEqualByComparingTo("100");
        assertThat(new BigDecimal(position.get("exitPrice").asString())).isEqualByComparingTo("110");
        assertThat(position.get("exitSource").asString()).isEqualTo("MANUAL");
        assertThat(position.get("executionCount").asInt()).isEqualTo(3);
        assertThat(position.get("hasStopLoss").asBoolean()).isFalse();
        // 10 × (110 − 100) = 100 de gain avant frais, 1 + 1 + 2 = 4 de frais
        assertThat(new BigDecimal(position.get("fees").asString())).isEqualByComparingTo("4");
        assertThat(new BigDecimal(position.get("realizedPnl").asString())).isEqualByComparingTo("96");
    }

    @Test
    void aStopLossPlacedOnThePositionIsRecognised() {
        trade("BUY", "10");
        assertThat(api.put(
                        "/api/v1/protections",
                        Map.of("portfolioId", portfolio, "symbol", "AAPL", "stopLossPrice", "90"),
                        trader))
                .hasStatusOk();
        trade("SELL", "10");

        assertThat(debrief().get("positions").get(0).get("hasStopLoss").asBoolean())
                .isTrue();
    }

    @Test
    void aTakeProfitAloneDoesNotLimitALoss() {
        trade("BUY", "10");
        assertThat(api.put(
                        "/api/v1/protections",
                        Map.of("portfolioId", portfolio, "symbol", "AAPL", "takeProfitPrice", "150"),
                        trader))
                .hasStatusOk();
        trade("SELL", "10");

        assertThat(debrief().get("positions").get(0).get("hasStopLoss").asBoolean())
                .isFalse();
    }

    @Test
    void aResetPositionIsNotDebriefed() {
        trade("BUY", "10");
        assertThat(api.post("/api/v1/portfolios/" + portfolio + "/reset", Map.of(), trader))
                .hasStatusOk();

        assertThat(debrief().get("positions").size()).isZero();
    }

    @Test
    void nobodyElseReadsThisDebrief() {
        String stranger = api.login(api.registerVerifiedClient("coach-tiers", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get("/api/v1/portfolios/" + portfolio + "/debrief", stranger))
                .hasStatus(404);
    }
}
