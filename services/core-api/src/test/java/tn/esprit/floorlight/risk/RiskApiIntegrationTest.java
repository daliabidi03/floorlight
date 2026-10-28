package tn.esprit.floorlight.risk;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Benchmark;
import tn.esprit.floorlight.risk.domain.RiskReport.BondSummary;
import tn.esprit.floorlight.risk.domain.RiskReport.Correlations;
import tn.esprit.floorlight.risk.domain.RiskReport.DataSource;
import tn.esprit.floorlight.risk.domain.RiskReport.Diversification;
import tn.esprit.floorlight.risk.domain.RiskReport.DiversificationLevel;
import tn.esprit.floorlight.risk.domain.RiskReport.Exposure;
import tn.esprit.floorlight.risk.domain.RiskReport.LargestPosition;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;
import tn.esprit.floorlight.risk.domain.RiskReport.PositionRisk;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskFreeRate;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Indicateurs de risque d'un portefeuille (RSK-02, UI-08) par l'API : la composition du moment part
 * chez le calculateur (market-engine, remplacé ici), le rapport revient avec ses montants arrondis
 * aux décimales de la devise.
 */
@IntegrationTest
class RiskApiIntegrationTest {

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
        trader = api.login(api.registerVerifiedClient("risque", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        calculator.reset();
        model.reset();
    }

    @AfterEach
    void restore() {
        calculator.reset();
    }

    private String openPortfolio(String currency) {
        return api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Risque " + currency, "referenceCurrency", currency, "initialCapital", "10000"),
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

    private MvcTestResult riskOf(String portfolioId) {
        return api.get("/api/v1/portfolios/" + portfolioId + "/risk", trader);
    }

    /** Un rapport complet : une action et une obligation, chiffres choisis pour vérifier l'arrondi. */
    private static RiskReport completeReport() {
        return new RiskReport(
                RiskStatus.COMPLETE,
                0.95,
                1,
                252,
                Optional.of(LocalDate.of(2025, 10, 24)),
                Optional.of(LocalDate.of(2026, 10, 26)),
                new Exposure(Optional.of(0.1), Optional.of(0.1), Optional.of(1.0), Optional.of(1.0)),
                Optional.of(new PortfolioIndicators(
                        0.0812,
                        Optional.of(0.1534),
                        Optional.of(0.31),
                        Optional.empty(),
                        0.1123,
                        Optional.of(0.64),
                        List.of(new Loss(VarMethod.HISTORICAL, 152.345, 0.015, 201.115, 0.0201)))),
                List.of(new PositionRisk(
                        "AAPL",
                        "EQUITY",
                        1000.0,
                        Optional.of(0.1),
                        Optional.of(0.28),
                        Optional.of(41.005),
                        Optional.of(1.12),
                        Optional.empty())),
                Optional.of(new Correlations(
                        List.of("AAPL", "UST-2031", "AIR"),
                        List.of(List.of(1.0, -0.12, 0.4), List.of(-0.12, 1.0, 0.05), Arrays.asList(0.4, 0.05, null)))),
                Optional.of(new BondSummary(3940.0, 4.33, 1.7063, 170.625)),
                Optional.of(new Diversification(
                        43, DiversificationLevel.MEDIUM, 2.6316, 2, Optional.of(0.1333), 13.158, 8.333, 21.667)),
                Optional.of(new LargestPosition("AAPL", 0.5)),
                new Benchmark("SPX", "S&P 500", false),
                Optional.of(new RiskFreeRate(0.0375, "US", "2026-09", "FRED")),
                "REAL_DELAYED",
                List.of(new DataSource(
                        "SYNTHETIC",
                        "Historique synthétique",
                        Optional.empty(),
                        "Données synthétiques",
                        Optional.of(Instant.parse("2026-10-27T00:00:00Z")))),
                true,
                10_000,
                20_261_028L);
    }

    @Test
    void theCompositionOfTheMomentIsEvaluated() {
        String portfolioId = openPortfolio("USD");
        buyTenApplesAtOneHundred(portfolioId);
        calculator.thenAnswer(completeReport());

        MvcTestResult result = riskOf(portfolioId);

        assertThat(result).hasStatusOk();
        assertThat(calculator.lastQuery()).hasValueSatisfying(query -> {
            assertThat(query.referenceCurrency()).isEqualTo("USD");
            assertThat(query.cash()).isEqualByComparingTo("9000.00");
            assertThat(query.holdings())
                    .singleElement()
                    .satisfies(holding -> assertThat(holding)
                            .usingRecursiveComparison()
                            .withComparatorForType(BigDecimal::compareTo, BigDecimal.class)
                            .isEqualTo(new RiskHolding("AAPL", BigDecimal.TEN, new BigDecimal("1000"))));
        });
        JsonNode body = api.body(result);
        assertThat(body.get("status").asString()).isEqualTo("COMPLETE");
        assertThat(body.get("totalValue").asString()).isEqualTo("10000.00");
        assertThat(body.get("positions").get(0).get("value").asString()).isEqualTo("1000.00");
        assertThat(body.get("annualizedVolatility").asDouble()).isEqualTo(0.1534);
        assertThat(body.get("sortinoRatio").isNull()).isTrue();
        assertThat(body.get("benchmark").get("symbol").asString()).isEqualTo("SPX");
        assertThat(body.get("riskFreeRateZone").asString()).isEqualTo("US");
        assertThat(body.get("hasSyntheticHistory").asBoolean()).isTrue();
        // Diversification (F-RSK-12) et conseils écrits par le serveur
        assertThat(body.get("diversificationScore").asInt()).isEqualTo(43);
        assertThat(body.get("diversificationLevel").asString()).isEqualTo("MEDIUM");
        assertThat(body.get("largestPositionSymbol").asString()).isEqualTo("AAPL");
        assertThat(body.get("diversificationAdvice").get(0).asString().replace('\u202f', ' '))
                .isEqualTo("AAPL pèse 50 % de vos positions : allégez-la, ou ajoutez d'autres positions.");
    }

    @Test
    void amountsAreRoundedToTheDecimalsOfTheCurrencyHalfToEven() {
        String portfolioId = openPortfolio("USD");
        calculator.thenAnswer(completeReport());

        JsonNode body = api.body(riskOf(portfolioId));

        // 152,345 → 152,34 (au plus proche pair) ; 201,115 → 201,12 ; 41,005 → 41,00
        JsonNode loss = body.get("losses").get(0);
        assertThat(loss.get("valueAtRisk").asString()).isEqualTo("152.34");
        assertThat(loss.get("expectedShortfall").asString()).isEqualTo("201.12");
        assertThat(body.get("positions").get(0).get("valueAtRisk").asString()).isEqualTo("41.00");
        assertThat(body.get("bondDv01").asString()).isEqualTo("1.71");
        assertThat(body.get("bondRateShockLoss").asString()).isEqualTo("170.62");
    }

    @Test
    void aYenPortfolioShowsWholeYen() {
        String portfolioId = openPortfolio("JPY");
        calculator.thenAnswer(completeReport());

        JsonNode body = api.body(riskOf(portfolioId));

        assertThat(body.get("losses").get(0).get("valueAtRisk").asString()).isEqualTo("152");
    }

    @Test
    void correlationsComeAsPairsAndAFlatSeriesHasNone() {
        String portfolioId = openPortfolio("USD");
        calculator.thenAnswer(completeReport());

        JsonNode pairs = api.body(riskOf(portfolioId)).get("correlations");

        assertThat(pairs).hasSize(3);
        assertThat(pairs.get(0).get("first").asString()).isEqualTo("AAPL");
        assertThat(pairs.get(0).get("second").asString()).isEqualTo("UST-2031");
        assertThat(pairs.get(0).get("coefficient").asDouble()).isEqualTo(-0.12);
        assertThat(pairs.get(2).get("coefficient").asDouble()).isEqualTo(0.05);
    }

    @Test
    void cashOnlyHasNoIndicator() {
        String portfolioId = openPortfolio("EUR");

        JsonNode body = api.body(riskOf(portfolioId));

        assertThat(body.get("status").asString()).isEqualTo("NO_POSITION");
        assertThat(body.get("losses")).isEmpty();
        assertThat(body.get("annualizedVolatility").isNull()).isTrue();
        assertThat(body.get("totalValue").asString()).isEqualTo("10000.00");
    }

    @Test
    void anotherClientsPortfolioIsNotFound() {
        String portfolioId = openPortfolio("USD");
        String stranger = api.login(api.registerVerifiedClient("curieux", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        MvcTestResult result = api.get("/api/v1/portfolios/" + portfolioId + "/risk", stranger);

        assertThat(result).hasStatus(404);
        assertThat(api.body(result).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
        assertThat(calculator.lastQuery()).isEmpty();
    }

    @Test
    void withoutTheCalculatorTheRefusalIsExplained() {
        String portfolioId = openPortfolio("USD");
        calculator.setUnavailable(true);

        MvcTestResult result = riskOf(portfolioId);

        assertThat(result).hasStatus(503);
        assertThat(api.body(result).get("code").asString()).isEqualTo("RISK_UNAVAILABLE");
    }
}
