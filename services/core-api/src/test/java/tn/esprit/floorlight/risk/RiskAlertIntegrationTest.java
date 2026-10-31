package tn.esprit.floorlight.risk;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.risk.application.RiskAlertService;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Benchmark;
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
 * Alertes de risque (RSK-04) : 10 000 USD, 10 Apple achetées à 100 USD (10 % du portefeuille). Les
 * contrôles passent par le fil des mesures, que le test déroule lui-même ; la veille du marché est
 * lancée par le test.
 */
@IntegrationTest
class RiskAlertIntegrationTest {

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
    private ManualTaskExecutor riskThread;

    @Autowired
    private RiskAlertService alertService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String trader;
    private String portfolioId;

    @BeforeEach
    void openADollarPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("alertes", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        calculator.reset();
        riskThread.discardPending();
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Alertes", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    @AfterEach
    void restore() {
        calculator.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
    }

    private void buyTenApples() {
        buyApples(portfolioId, "10");
    }

    private void buyApples(String portfolio, String quantity) {
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId", portfolio,
                                "symbol", "AAPL",
                                "side", "BUY",
                                "orderType", "MARKET",
                                "quantity", quantity,
                                "timeInForce", "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private void limitApple(String threshold) {
        Map<String, String> rule = new HashMap<>(
                Map.of("kind", "MAX_POSITION_WEIGHT", "target", "AAPL", "threshold", threshold, "severity", "WARN"));
        assertThat(api.put(
                        "/api/v1/portfolios/" + portfolioId + "/risk-limits", Map.of("rules", List.of(rule)), trader))
                .hasStatusOk();
    }

    private String alertsPath() {
        return "/api/v1/portfolios/" + portfolioId + "/risk-alerts";
    }

    private JsonNode alerts() {
        return api.body(api.get(alertsPath(), trader)).get("alerts");
    }

    private static String normalized(String text) {
        return text.replace('\u202f', ' ');
    }

    @Test
    void aMarketMoveBeyondALimitOpensAnAlertThatClosesWhenThePriceFallsBack() {
        buyTenApples();
        limitApple("0.12");
        riskThread.runPending();
        assertThat(alerts()).isEmpty();

        // Apple à 150 : 1 500 / (9 000 + 1 500) = 0,142857 > 12 %, sans aucun ordre
        MarketQuotes.publish(quotes, "AAPL", "150");
        alertService.sweep();

        JsonNode alert = alerts().get(0);
        assertThat(alert.get("cause").asString()).isEqualTo("MARKET_MOVE");
        assertThat(alert.get("isOpen").asBoolean()).isTrue();
        assertThat(alert.get("latestObserved").asString()).isEqualTo("0.142857");
        assertThat(normalized(alert.get("message").asString()))
                .isEqualTo("AAPL : 14,3 % du portefeuille, au-delà du seuil d'avertissement de 12 %.");
        assertThat(alert.get("advice").asString())
                .isEqualTo("L'ordre reste possible ; vendez-en une partie, ou relevez le seuil si ce poids est voulu.");

        // Apple à 110 : 1 100 / 10 100 = 0,108911 < 12 % : l'alerte se referme
        MarketQuotes.publish(quotes, "AAPL", "110");
        alertService.sweep();

        JsonNode closed = alerts().get(0);
        assertThat(closed.get("id").asString()).isEqualTo(alert.get("id").asString());
        assertThat(closed.get("isOpen").asBoolean()).isFalse();
        assertThat(closed.get("advice").isNull()).isTrue();
        assertThat(normalized(closed.get("message").asString()))
                .endsWith("Depuis, la part est repassée sous ce seuil.");
    }

    @Test
    void anExecutionBeyondAWarningLimitOpensAnAlertAfterTheTrade() {
        limitApple("0.05");
        riskThread.runPending();

        buyTenApples();
        riskThread.runPending();

        JsonNode alert = alerts().get(0);
        assertThat(alert.get("cause").asString()).isEqualTo("AFTER_TRADE");
        assertThat(alert.get("observedAtOpening").asString()).isEqualTo("0.100000");
        assertThat(alerts()).hasSize(1);
    }

    @Test
    void loweringALimitUnderTheCurrentWeightOpensAnAlert() {
        buyTenApples();
        riskThread.runPending();

        limitApple("0.08");
        riskThread.runPending();

        assertThat(alerts().get(0).get("cause").asString()).isEqualTo("LIMIT_CHANGE");
    }

    @Test
    void aTradeMeasuredAfterALimitChangeIsJudgedByTheLimitsOfItsTime() {
        // L'achat (10 %) respecte la limite de la plateforme ; la limite est abaissée avant sa mesure
        buyTenApples();
        limitApple("0.08");

        riskThread.runPending();

        assertThat(alerts())
                .singleElement()
                .satisfies(alert -> assertThat(alert.get("cause").asString()).isEqualTo("LIMIT_CHANGE"));
    }

    @Test
    void aLimitChangeWaitsForOneBatchOfTheMarketSweepAtMost() {
        buyTenApples();
        // Quatre autres portefeuilles à surveiller : la veille en compte au moins cinq, en lots de deux
        for (int index = 1; index <= 4; index++) {
            String other = api.body(api.post(
                            "/api/v1/portfolios",
                            Map.of("name", "Veille " + index, "referenceCurrency", "USD", "initialCapital", "10000"),
                            trader))
                    .get("id")
                    .asString();
            buyApples(other, "1");
        }
        riskThread.runPending();

        alertService.scheduleSweep();
        riskThread.runNext();
        assertThat(riskThread.pendingCount())
                .as("la veille rend la main après son premier lot")
                .isEqualTo(1);

        // Le client abaisse sa limite pendant la veille : son contrôle passe après le lot déjà en file
        limitApple("0.08");
        riskThread.runNext();
        riskThread.runNext();
        assertThat(alerts())
                .singleElement()
                .satisfies(alert -> assertThat(alert.get("cause").asString()).isEqualTo("LIMIT_CHANGE"));
        assertThat(riskThread.pendingCount())
                .as("la veille n'est pas finie quand l'alerte du client paraît")
                .isPositive();

        // La veille finie, la suivante peut partir
        riskThread.runPending();
        alertService.scheduleSweep();
        assertThat(riskThread.pendingCount()).isEqualTo(1);
        riskThread.runPending();
    }

    @Test
    void theSweepOnlyAsksMarketEngineByBatches() {
        // Cinq portefeuilles investis (et ceux des autres tests) ; lots de deux dans les tests
        buyTenApples();
        for (int index = 1; index <= 4; index++) {
            String other = api.body(api.post(
                            "/api/v1/portfolios",
                            Map.of("name", "Lot " + index, "referenceCurrency", "USD", "initialCapital", "10000"),
                            trader))
                    .get("id")
                    .asString();
            buyApples(other, "1");
        }
        riskThread.runPending();
        calculator.reset();

        alertService.sweep();

        // La base est partagée par les tests : d'autres portefeuilles investis sont aussi veillés
        int measured = calculator.batchedPortfolios();
        assertThat(measured).isGreaterThanOrEqualTo(5);
        assertThat(calculator.singleCalls())
                .as("aucun appel portefeuille par portefeuille")
                .isZero();
        assertThat(calculator.batchSizes()).allSatisfy(size -> assertThat(size).isBetween(1, 2));
    }

    @Test
    void aSweepBetweenALimitChangeAndItsCheckLeavesTheCauseToTheCheck() {
        buyTenApples();
        riskThread.runPending();
        limitApple("0.08");

        // La veille passe avant le contrôle du changement de limites, encore en file
        alertService.sweep();
        riskThread.runPending();

        assertThat(alerts())
                .singleElement()
                .satisfies(alert -> assertThat(alert.get("cause").asString()).isEqualTo("LIMIT_CHANGE"));
    }

    @Test
    void aSweepBetweenATradeAndItsReviewLeavesTheCauseToTheReview() {
        limitApple("0.05");
        riskThread.runPending();
        buyTenApples();

        alertService.sweep();
        riskThread.runPending();

        assertThat(alerts())
                .singleElement()
                .satisfies(alert -> assertThat(alert.get("cause").asString()).isEqualTo("AFTER_TRADE"));
    }

    @Test
    void aVarAlertStaysOpenWhileTheVarCannotBeMeasured() {
        buyTenApples();
        riskThread.runPending();
        // VaR 4 % de la valeur, au-delà du seuil d'avertissement de la plateforme (3 %)
        calculator.thenAnswer(reportWithVar(0.04));
        alertService.sweep();
        assertThat(alerts().get(0).get("kind").asString()).isEqualTo("MAX_DAILY_VAR");
        assertThat(alerts().get(0).get("subject").isNull()).isTrue();

        calculator.setUnavailable(true);
        alertService.sweep();
        assertThat(alerts().get(0).get("isOpen").asBoolean()).isTrue();

        calculator.setUnavailable(false);
        calculator.thenAnswer(reportWithVar(0.01));
        alertService.sweep();
        assertThat(alerts().get(0).get("isOpen").asBoolean()).isFalse();
    }

    @Test
    void readingAnAlertKeepsItOpenAndOnlyItsOwnerCanReadIt() {
        limitApple("0.05");
        buyTenApples();
        riskThread.runPending();
        String alertId = alerts().get(0).get("id").asString();
        String stranger = api.login(api.registerVerifiedClient("lecteur", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        MvcTestResult read = api.post(alertsPath() + "/" + alertId + "/acknowledgement", Map.of(), trader);

        assertThat(read).hasStatusOk();
        assertThat(api.body(read).get("acknowledgedAt").isNull()).isFalse();
        assertThat(api.body(read).get("isOpen").asBoolean()).isTrue();
        // Un contrôle suivant garde l'accusé de lecture
        alertService.sweep();
        assertThat(alerts().get(0).get("acknowledgedAt").isNull()).isFalse();
        MvcTestResult foreign = api.post(alertsPath() + "/" + alertId + "/acknowledgement", Map.of(), stranger);
        assertThat(foreign).hasStatus(404);
        assertThat(api.body(foreign).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
        MvcTestResult unknown = api.post(alertsPath() + "/" + UUID.randomUUID() + "/acknowledgement", Map.of(), trader);
        assertThat(api.body(unknown).get("code").asString()).isEqualTo("RISK_ALERT_NOT_FOUND");
    }

    @Test
    void aResetClosesTheOpenAlertsRightAway() {
        limitApple("0.05");
        buyTenApples();
        riskThread.runPending();
        assertThat(alerts()).hasSize(1);

        assertThat(api.post("/api/v1/portfolios/" + portfolioId + "/reset", Map.of(), trader))
                .hasStatusOk();
        riskThread.runPending();

        assertThat(alerts()).isEmpty();
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.risk_alerts WHERE portfolio_id = ?::uuid AND resolved_at IS NULL",
                        Integer.class,
                        portfolioId))
                .isZero();
    }

    /** Un rapport complet dont seule compte la VaR historique, en part de la valeur. */
    private static RiskReport reportWithVar(double varRatio) {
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
                        List.of(new Loss(
                                VarMethod.HISTORICAL,
                                varRatio * 10_000,
                                varRatio,
                                varRatio * 13_000,
                                varRatio * 1.3)))),
                List.of(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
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
