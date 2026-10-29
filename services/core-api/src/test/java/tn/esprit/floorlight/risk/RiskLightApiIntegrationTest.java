package tn.esprit.floorlight.risk;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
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
import tn.esprit.floorlight.support.ScriptedRiskCalculator;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Feu de risque du portefeuille tel qu'il est (RSK-01, ADR-013 D7) par l'API : 10 Apple à 100 USD
 * dans 10 000 USD (10 %), limites de la plateforme, VaR mesurée par le calculateur (remplacé ici).
 */
@IntegrationTest
class RiskLightApiIntegrationTest {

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
    private ScriptedRiskCalculator calculator;

    private ApiClient api;
    private String trader;

    @BeforeEach
    void signIn() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("feu", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        calculator.reset();
        model.reset();
    }

    @AfterEach
    void restore() {
        calculator.reset();
    }

    private String openPortfolio() {
        return api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Feu", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    private void buyTenApplesAtOneHundred(String portfolioId) {
        MarketQuotes.publish(quotes, "AAPL", "100");
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId", portfolioId,
                                "symbol", "AAPL",
                                "side", "BUY",
                                "orderType", "MARKET",
                                "quantity", "10",
                                "timeInForce", "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private MvcTestResult lightOf(String portfolioId, String token) {
        return api.get("/api/v1/portfolios/" + portfolioId + "/risk-light", token);
    }

    @Test
    void everyLimitIsMeasuredOnTheCompositionOfTheMoment() {
        String portfolioId = openPortfolio();
        buyTenApplesAtOneHundred(portfolioId);
        calculator.thenAnswer(ScriptedRiskCalculator.withHistoricalVar(0.015));

        MvcTestResult result = lightOf(portfolioId, trader);

        assertThat(result).hasStatusOk();
        JsonNode body = api.body(result);
        // VaR 1,5 % : 60 × 0,015 / 0,03 = 30 ; AAPL 10 % : 60 × 0,10 / 0,40 = 15 ; actions 10 % : 7,5 → 8
        assertThat(body.get("referenceCurrency").asString()).isEqualTo("USD");
        assertThat(body.get("score").asInt()).isEqualTo(30);
        assertThat(body.get("light").asString()).isEqualTo("GREEN");
        assertThat(body.get("isVarMeasured").asBoolean()).isTrue();
        assertThat(body.get("measuredAt").asString()).isNotBlank();
        JsonNode apple = body.get("usages").get(1);
        assertThat(apple.get("kind").asString()).isEqualTo("MAX_POSITION_WEIGHT");
        assertThat(apple.get("subject").asString()).isEqualTo("AAPL");
        assertThat(new BigDecimal(apple.get("share").asString())).isEqualByComparingTo("0.10");
        assertThat(new BigDecimal(apple.get("warningThreshold").asString())).isEqualByComparingTo("0.40");
        assertThat(new BigDecimal(apple.get("blockingThreshold").asString())).isEqualByComparingTo("0.60");
        assertThat(apple.get("score").asInt()).isEqualTo(15);
        assertThat(apple.get("level").asString()).isEqualTo("BELOW");
        assertThat(body.get("usages").get(2).get("score").asInt()).isEqualTo(8);
        assertThat(body.get("reasons").get(0).asString().replace(' ', ' '))
                .isEqualTo("VaR 95 % à 1 jour : 1,50 % de la valeur (avertissement au-delà de 3 %).");
    }

    @Test
    void withoutTheCalculatorTheLightJudgesTheSharesAndSaysSo() {
        String portfolioId = openPortfolio();
        buyTenApplesAtOneHundred(portfolioId);
        calculator.setUnavailable(true);

        JsonNode body = api.body(lightOf(portfolioId, trader));

        assertThat(body.get("isVarMeasured").asBoolean()).isFalse();
        assertThat(body.get("score").asInt()).isEqualTo(15);
        assertThat(body.get("usages")).hasSize(2);
    }

    @Test
    void cashOnlyIsGreenWithoutAskingTheCalculator() {
        String portfolioId = openPortfolio();

        JsonNode body = api.body(lightOf(portfolioId, trader));

        assertThat(body.get("score").asInt()).isZero();
        assertThat(body.get("light").asString()).isEqualTo("GREEN");
        assertThat(body.get("usages")).isEmpty();
        assertThat(calculator.lastQuery()).isEmpty();
    }

    @Test
    void anotherClientsPortfolioIsNotFound() {
        String portfolioId = openPortfolio();
        String stranger = api.login(api.registerVerifiedClient("voisin", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        MvcTestResult result = lightOf(portfolioId, stranger);

        assertThat(result).hasStatus(404);
        assertThat(api.body(result).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
    }
}
