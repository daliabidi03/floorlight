package tn.esprit.floorlight.risk;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Benchmark;
import tn.esprit.floorlight.risk.domain.RiskReport.Diversification;
import tn.esprit.floorlight.risk.domain.RiskReport.DiversificationLevel;
import tn.esprit.floorlight.risk.domain.RiskReport.Exposure;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.ManualTaskExecutor;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Effet de chaque exécution sur le risque (RSK-04) : 10 000 USD, Apple à 100 USD. La mesure a lieu
 * après la réponse, sur le fil des mesures, que le test déroule lui-même.
 */
@IntegrationTest
class PostTradeReviewIntegrationTest {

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

    @Autowired
    @Qualifier("riskReviewExecutor")
    private ManualTaskExecutor reviewThread;

    private ApiClient api;
    private String trader;
    private String portfolioId;

    @BeforeEach
    void openADollarPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("revue", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        calculator.reset();
        reviewThread.discardPending();
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Revue", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    @AfterEach
    void restore() {
        calculator.reset();
    }

    private MvcTestResult trade(String side, String quantity) {
        return api.post(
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
                UUID.randomUUID().toString());
    }

    private JsonNode snapshots() {
        return api.body(api.get("/api/v1/portfolios/" + portfolioId + "/risk-snapshots", trader));
    }

    @Test
    void eachExecutionIsMeasuredJustBeforeAndJustAfterOnceCommitted() {
        model.thenFill("AAPL", "100", "1.00");
        calculator.thenCompare(new RiskComparison(ScriptedRiskCalculator.emptyReport(), reportWith(0.012, 120.0)));

        assertThat(trade("BUY", "10")).hasStatus(201);

        // Mesurée après la réponse, sur son propre fil : rien encore
        assertThat(snapshots().get("snapshots")).isEmpty();
        assertThat(reviewThread.pendingCount()).isEqualTo(1);
        reviewThread.runPending();

        assertThat(calculator.lastComparedBefore()).hasValueSatisfying(before -> {
            assertThat(before.cash()).isEqualByComparingTo("10000");
            assertThat(before.holdings()).isEmpty();
        });
        assertThat(calculator.lastQuery()).hasValueSatisfying(after -> {
            assertThat(after.cash()).isEqualByComparingTo("8999");
            assertThat(after.holdings())
                    .singleElement()
                    .satisfies(holding -> assertThat(holding.value()).isEqualByComparingTo("1000"));
        });
        JsonNode body = snapshots();
        assertThat(body.get("referenceCurrency").asString()).isEqualTo("USD");
        JsonNode snapshot = body.get("snapshots").get(0);
        assertThat(snapshot.get("symbol").asString()).isEqualTo("AAPL");
        assertThat(snapshot.get("side").asString()).isEqualTo("BUY");
        assertThat(snapshot.get("quantity").asString()).isEqualTo("10");
        // 10 000 avant ; 8 999 + 1 000 = 9 999 après (1 USD de frais)
        assertThat(snapshot.get("value").get("before").asString()).isEqualTo("10000.00");
        assertThat(snapshot.get("value").get("after").asString()).isEqualTo("9999.00");
        // 1 000 / 9 999 = 0,1000100… → 0,100010
        assertThat(snapshot.get("exposure").get("before").asString()).isEqualTo("0.000000");
        assertThat(snapshot.get("exposure").get("after").asString()).isEqualTo("0.100010");
        assertThat(snapshot.get("weight").get("after").asString()).isEqualTo("0.100010");
        // Statistiques de market-engine : rien à mesurer avant (que des liquidités)
        assertThat(snapshot.get("varRatio").get("before").isNull()).isTrue();
        assertThat(snapshot.get("varRatio").get("after").asString()).isEqualTo("0.012000");
        assertThat(snapshot.get("varAmount").get("after").asString()).isEqualTo("120.00");
        assertThat(snapshot.get("volatility").get("after").asString()).isEqualTo("0.150000");
        assertThat(snapshot.get("diversification").get("before").isNull()).isTrue();
        assertThat(snapshot.get("diversification").get("after").asInt()).isEqualTo(18);
    }

    @Test
    void aSaleThatClosesThePositionIsValuedAtTheCurrentPriceBefore() {
        trade("BUY", "10");
        reviewThread.runPending();
        MarketQuotes.publish(quotes, "AAPL", "110");

        assertThat(trade("SELL", "10")).hasStatus(201);
        reviewThread.runPending();

        JsonNode list = snapshots().get("snapshots");
        assertThat(list).hasSize(2);
        JsonNode sale = list.get(0);
        assertThat(sale.get("side").asString()).isEqualTo("SELL");
        // Avant : 9 000 + 10 × 110 = 10 100, Apple 1 100 / 10 100 = 0,108911 ; après : tout en liquidités
        assertThat(sale.get("value").get("before").asString()).isEqualTo("10100.00");
        assertThat(sale.get("weight").get("before").asString()).isEqualTo("0.108911");
        assertThat(sale.get("weight").get("after").asString()).isEqualTo("0.000000");
        assertThat(sale.get("exposure").get("after").asString()).isEqualTo("0.000000");
        assertThat(list.get(1).get("side").asString()).isEqualTo("BUY");
    }

    @Test
    void withoutTheCalculatorValueAndSharesAreStillMeasured() {
        calculator.setUnavailable(true);

        trade("BUY", "10");
        reviewThread.runPending();

        JsonNode snapshot = snapshots().get("snapshots").get(0);
        assertThat(snapshot.get("exposure").get("after").asString()).isEqualTo("0.100000");
        assertThat(snapshot.get("varRatio").get("before").isNull()).isTrue();
        assertThat(snapshot.get("varRatio").get("after").isNull()).isTrue();
        assertThat(snapshot.get("volatility").get("after").isNull()).isTrue();
        assertThat(snapshot.get("diversification").get("after").isNull()).isTrue();
    }

    @Test
    void aResetStartsAFreshList() {
        trade("BUY", "10");
        reviewThread.runPending();

        assertThat(api.post("/api/v1/portfolios/" + portfolioId + "/reset", Map.of(), trader))
                .hasStatusOk();

        assertThat(snapshots().get("snapshots")).isEmpty();
    }

    @Test
    void anotherClientsPortfolioIsNotFound() {
        String stranger = api.login(api.registerVerifiedClient("indiscret", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        MvcTestResult result = api.get("/api/v1/portfolios/" + portfolioId + "/risk-snapshots", stranger);

        assertThat(result).hasStatus(404);
        assertThat(api.body(result).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
    }

    /** Après l'ordre : VaR historique donnée, volatilité 15 %, diversification 18 (faible). */
    private static RiskReport reportWith(double varRatio, double varAmount) {
        return new RiskReport(
                RiskStatus.COMPLETE,
                0.95,
                1,
                252,
                Optional.of(LocalDate.of(2025, 10, 24)),
                Optional.of(LocalDate.of(2026, 10, 26)),
                new Exposure(Optional.of(0.1), Optional.of(0.1), Optional.of(1.0), Optional.of(1.0)),
                Optional.of(new PortfolioIndicators(
                        0.05,
                        Optional.of(0.15),
                        Optional.empty(),
                        Optional.empty(),
                        0.08,
                        Optional.empty(),
                        List.of(new Loss(VarMethod.HISTORICAL, varAmount, varRatio, varAmount * 1.3, varRatio * 1.3)))),
                List.of(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(new Diversification(18, DiversificationLevel.LOW, 1.0, 1, Optional.empty(), 0, 18, 0)),
                Optional.empty(),
                new Benchmark("SPX", "S&P 500", false),
                Optional.empty(),
                "SIMULATED",
                List.of(),
                false,
                10_000,
                20_261_028L);
    }
}
