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
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Benchmark;
import tn.esprit.floorlight.risk.domain.RiskReport.Exposure;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;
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
 * Limites de risque et feu de risque d'un ordre (RSK-01, RSK-03) par l'API : 10 000 USD, Apple à
 * 100 USD ; la limite de la plateforme par instrument est de 40 %, bloquante.
 */
@IntegrationTest
class RiskLimitsApiIntegrationTest {

    private static final String CHECKS = "/api/v1/pre-trade-checks";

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
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String trader;
    private String portfolioId;

    @BeforeEach
    void openADollarPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("limites", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        calculator.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Limites", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    @AfterEach
    void restore() {
        calculator.reset();
    }

    private String limitsPath() {
        return "/api/v1/portfolios/" + portfolioId + "/risk-limits";
    }

    private MvcTestResult replaceLimits(List<Map<String, String>> rules) {
        return api.put(limitsPath(), Map.of("rules", rules), trader);
    }

    private static Map<String, String> rule(String kind, String target, String threshold, String severity) {
        Map<String, String> rule = new HashMap<>(Map.of("kind", kind, "threshold", threshold, "severity", severity));
        if (target != null) {
            rule.put("target", target);
        }
        return rule;
    }

    private MvcTestResult check(String side, String quantity) {
        return api.post(
                CHECKS,
                Map.of("portfolioId", portfolioId, "symbol", "AAPL", "side", side, "quantity", quantity),
                trader);
    }

    private MvcTestResult buy(String quantity) {
        return api.post(
                "/api/v1/orders",
                Map.of(
                        "portfolioId", portfolioId,
                        "symbol", "AAPL",
                        "side", "BUY",
                        "orderType", "MARKET",
                        "quantity", quantity,
                        "timeInForce", "GTC"),
                trader,
                "Idempotency-Key",
                UUID.randomUUID().toString());
    }

    @Test
    void aNewPortfolioFollowsThePlatformLimits() {
        JsonNode body = api.body(api.get(limitsPath(), trader));

        assertThat(body.get("referenceCurrency").asString()).isEqualTo("USD");
        assertThat(body.get("rules")).hasSize(4);
        assertThat(body.get("rules").get(0).get("kind").asString()).isEqualTo("MAX_POSITION_WEIGHT");
        assertThat(body.get("rules").get(0).get("threshold").asString()).isEqualTo("0.40");
        assertThat(body.get("rules").get(0).get("severity").asString()).isEqualTo("BLOCK");
        body.get("rules")
                .forEach(rule ->
                        assertThat(rule.get("isPlatformDefault").asBoolean()).isTrue());
    }

    @Test
    void theOwnerSetsGeneralAndTargetedLimitsAndTheChangeIsAudited() {
        MvcTestResult replaced = replaceLimits(List.of(
                rule("MAX_POSITION_WEIGHT", null, "0.25", "WARN"),
                rule("MAX_POSITION_WEIGHT", "AAPL", "0.60", "BLOCK"),
                rule("MAX_CURRENCY_WEIGHT", "EUR", "0.30", "BLOCK")));

        assertThat(replaced).hasStatusOk();
        JsonNode rules = api.body(api.get(limitsPath(), trader)).get("rules");
        // Par type, la règle générale d'abord ; la plateforme pour les types sans règle générale
        assertThat(rules).hasSize(6);
        assertThat(rules.get(0).get("threshold").asString()).isEqualTo("0.2500");
        assertThat(rules.get(1).get("target").asString()).isEqualTo("AAPL");
        assertThat(rules.get(2).get("kind").asString()).isEqualTo("MAX_ASSET_CLASS_WEIGHT");
        assertThat(rules.get(2).get("isPlatformDefault").asBoolean()).isTrue();
        assertThat(rules.get(3).get("isPlatformDefault").asBoolean()).isTrue();
        assertThat(rules.get(4).get("target").asString()).isEqualTo("EUR");
        assertThat(rules.get(4).get("isPlatformDefault").asBoolean()).isFalse();
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'RISK_LIMITS_CHANGED' AND target_id = ?",
                        Integer.class,
                        portfolioId))
                .isEqualTo(1);
    }

    @Test
    void badLimitsAreRefusedWithTheirReason() {
        assertThat(replaceLimits(List.of(rule("MAX_POSITION_WEIGHT", null, "1.5", "BLOCK"))))
                .hasStatus(400);
        MvcTestResult ownCurrency = replaceLimits(List.of(rule("MAX_CURRENCY_WEIGHT", "USD", "0.5", "WARN")));
        assertThat(ownCurrency).hasStatus(422);
        assertThat(api.body(ownCurrency).get("code").asString()).isEqualTo("LIMIT_TARGET_INVALID");
        MvcTestResult twice = replaceLimits(
                List.of(rule("MAX_DAILY_VAR", null, "0.02", "WARN"), rule("MAX_DAILY_VAR", null, "0.03", "BLOCK")));
        assertThat(api.body(twice).get("code").asString()).isEqualTo("LIMIT_DUPLICATE");
        MvcTestResult unknown = replaceLimits(List.of(rule("MAX_POSITION_WEIGHT", "NOPE", "0.5", "WARN")));
        assertThat(api.body(unknown).get("code").asString()).isEqualTo("LIMIT_TARGET_INVALID");
    }

    @Test
    void theRiskLightTurnsOrangeThenRedAsTheOrderGrows() {
        // 35 Apple à 100 : 35 % pour 40 % → 0,875, score 88 ; 50 Apple : 50 % → bloqué
        JsonNode orange = api.body(check("BUY", "35"));
        assertThat(orange.get("score").asInt()).isEqualTo(88);
        assertThat(orange.get("light").asString()).isEqualTo("ORANGE");
        assertThat(orange.get("isBlocked").asBoolean()).isFalse();
        assertThat(orange.get("tradeAmount").asString()).isEqualTo("3500.00");
        assertThat(orange.get("exposureAfter").asString()).isEqualTo("0.350000");

        JsonNode red = api.body(check("BUY", "50"));
        assertThat(red.get("light").asString()).isEqualTo("RED");
        assertThat(red.get("isBlocked").asBoolean()).isTrue();
        assertThat(red.get("reasons").get(0).asString().replace(' ', ' '))
                .isEqualTo("Bloqué : AAPL : 0,0 % → 50,0 % du portefeuille (limite 40 %, bloquante).");
        assertThat(red.get("usages").get(0).get("isBlocking").asBoolean()).isTrue();
    }

    @Test
    void theVarBeforeAndAfterComesFromTheCalculator() {
        calculator.thenCompare(new RiskComparison(ScriptedRiskCalculator.emptyReport(), completeReport(0.012, 120.0)));

        JsonNode body = api.body(check("BUY", "20"));

        assertThat(body.get("varBeforeRatio").asString()).isEqualTo("0");
        assertThat(body.get("varAfterRatio").asString()).isEqualTo("0.012000");
        assertThat(body.get("varAfterAmount").asString()).isEqualTo("120.00");
        assertThat(calculator.lastQuery()).hasValueSatisfying(after -> {
            assertThat(after.cash()).isEqualByComparingTo("8000");
            assertThat(after.holdings())
                    .singleElement()
                    .satisfies(holding -> assertThat(holding.value()).isEqualByComparingTo("2000"));
        });
    }

    @Test
    void anOrderBeyondABlockingLimitIsRefusedOnPlacementAndAudited() {
        MvcTestResult refused = buy("50");

        assertThat(refused).hasStatus(422);
        JsonNode problem = api.body(refused);
        assertThat(problem.get("code").asString()).isEqualTo("RISK_LIMIT_EXCEEDED");
        assertThat(problem.get("detail").asString()).startsWith("Ordre refusé. Bloqué : AAPL");
        assertThat(api.body(api.get("/api/v1/orders?portfolioId=" + portfolioId, trader)))
                .isEmpty();
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'ORDER_BLOCKED_BY_RISK'"
                                + " AND target_id = ? AND details ->> 'symbol' = 'AAPL'",
                        Integer.class,
                        portfolioId))
                .isEqualTo(1);

        // Le propriétaire relève sa limite pour Apple : l'ordre passe
        replaceLimits(List.of(rule("MAX_POSITION_WEIGHT", "AAPL", "0.60", "BLOCK")));
        assertThat(buy("50")).hasStatus(201);
    }

    @Test
    void anotherClientsLimitsAreNotFound() {
        String stranger = api.login(api.registerVerifiedClient("voisin", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get(limitsPath(), stranger)).hasStatus(404);
        assertThat(api.post(
                        CHECKS,
                        Map.of("portfolioId", portfolioId, "symbol", "AAPL", "side", "BUY", "quantity", "1"),
                        stranger))
                .hasStatus(404);
    }

    /** Un rapport complet dont seule la VaR historique compte ici. */
    private static RiskReport completeReport(double varRatio, double varAmount) {
        return new RiskReport(
                RiskStatus.COMPLETE,
                0.95,
                1,
                252,
                Optional.of(LocalDate.of(2025, 10, 24)),
                Optional.of(LocalDate.of(2026, 10, 26)),
                new Exposure(Optional.of(0.2), Optional.of(0.2), Optional.of(1.0), Optional.of(1.0)),
                Optional.of(new PortfolioIndicators(
                        0.05,
                        Optional.of(0.1),
                        Optional.empty(),
                        Optional.empty(),
                        0.08,
                        Optional.empty(),
                        List.of(new Loss(VarMethod.HISTORICAL, varAmount, varRatio, varAmount * 1.3, varRatio * 1.3)))),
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
