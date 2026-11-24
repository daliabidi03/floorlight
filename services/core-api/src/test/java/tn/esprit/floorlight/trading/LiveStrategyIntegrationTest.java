package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.ScriptedLiveStrategyEngine;
import tn.esprit.floorlight.trading.application.LiveStrategyTicker;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.LiveAnswer;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.SamePeriodBacktest;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Stratégie en direct (EXT-16) : 1 000 USD alloués sur Apple, à 100 USD. */
@IntegrationTest
class LiveStrategyIntegrationTest {

    private static final LocalDate MONDAY = LocalDate.of(2026, 11, 2);
    private static final LocalDate TUESDAY = MONDAY.plusDays(1);
    private static final String BECAUSE = "Acheté parce que le cours est au-dessus de sa moyenne.";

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
    private ScriptedLiveStrategyEngine engine;

    @Autowired
    private LiveStrategyTicker ticker;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String trader;
    private String portfolio;

    @BeforeEach
    void openPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("direct", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        engine.reset();
        jdbcTemplate.update("UPDATE core.live_strategies SET status = 'STOPPED', stopped_at = now()");
        MarketQuotes.publish(quotes, "AAPL", "100");
        // Une stratégie en direct ne décide qu'en Réel différé (ADR-107 D2)
        MarketQuotes.engineIn(quotes, QuoteSource.REAL_DELAYED);
        portfolio = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Direct", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    private MvcTestResult start(String portfolioId, String strategyKey) {
        return api.post(
                "/api/v1/live-strategies",
                Map.of(
                        "backtestId",
                        UUID.randomUUID().toString(),
                        "strategyKey",
                        strategyKey,
                        "portfolioId",
                        portfolioId,
                        "allocatedCapital",
                        "1000"),
                trader);
    }

    private String started() {
        MvcTestResult answer = start(portfolio, "s1");
        assertThat(answer).hasStatus(201);
        return api.body(answer).get("id").asString();
    }

    private static LiveAnswer buyAt(LocalDate day, boolean isSessionOpen) {
        return new LiveAnswer(day, new BigDecimal("100"), "BUY", BECAUSE, new BigDecimal("5"), isSessionOpen);
    }

    private JsonNode detail(String strategyId) {
        return api.body(api.get("/api/v1/live-strategies/" + strategyId, trader));
    }

    private JsonNode orders() {
        return api.body(api.get("/api/v1/orders?portfolioId=" + portfolio, trader));
    }

    @Test
    void aStrategyIsStartedAndAudited() {
        String strategyId = started();

        JsonNode strategy = detail(strategyId).get("strategy");
        assertThat(strategy.get("status").asString()).isEqualTo("RUNNING");
        assertThat(strategy.get("symbol").asString()).isEqualTo("AAPL");
        assertThat(new BigDecimal(strategy.get("heldQuantity").asString())).isEqualByComparingTo("0");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'LIVE_STRATEGY_STARTED' AND target_id = ?",
                        Long.class,
                        strategyId))
                .isEqualTo(1);
    }

    @Test
    void aStrategyPlacesNoOrderWhileTheEngineReplaysAndDecidesOnceItIsBackToReal() {
        // ADR-107 D2 (AUD-01) : pendant un rejeu, la décision est reportée sans être inscrite
        String strategyId = started();
        model.thenFill("AAPL", "100", "1.00");
        engine.thenAnswer(buyAt(MONDAY, true));
        MarketQuotes.engineIn(quotes, QuoteSource.HISTORICAL_REPLAY);

        ticker.decideForRunningStrategies();

        assertThat(detail(strategyId).get("decisions").size()).isZero();
        assertThat(orders().size()).isZero();
        MarketQuotes.engineIn(quotes, QuoteSource.REAL_DELAYED);
        engine.thenAnswer(buyAt(MONDAY, true));
        ticker.decideForRunningStrategies();
        assertThat(detail(strategyId).get("decisions").size()).isEqualTo(1);
    }

    @Test
    void aBuyDecisionTakesTheOrderPathAndExplainsItself() {
        String strategyId = started();
        model.thenFill("AAPL", "100", "1.00");
        engine.thenAnswer(buyAt(MONDAY, true));

        ticker.decideForRunningStrategies();

        JsonNode detail = detail(strategyId);
        JsonNode decision = detail.get("decisions").get(0);
        assertThat(decision.get("action").asString()).isEqualTo("BUY");
        assertThat(decision.get("reason").asString()).isEqualTo(BECAUSE);
        assertThat(decision.get("closeDay").asString()).isEqualTo("2026-11-02");
        assertThat(new BigDecimal(detail.get("strategy").get("heldQuantity").asString()))
                .isEqualByComparingTo("5");
        // 1 000 − 5 × 100 − 1 de frais
        assertThat(new BigDecimal(detail.get("strategy").get("cash").asString()))
                .isEqualByComparingTo("499");
        JsonNode order = orders().get(0);
        assertThat(order.get("id").asString()).isEqualTo(decision.get("orderId").asString());
        assertThat(order.get("source").asString()).isEqualTo("STRATEGY");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'ORDER_PLACED' AND target_id = ?",
                        Long.class,
                        order.get("id").asString()))
                .isEqualTo(1);
    }

    @Test
    void aCloseIsDecidedOnlyOnce() {
        String strategyId = started();
        model.thenFill("AAPL", "100", "1.00");
        engine.thenAnswer(buyAt(MONDAY, true));

        ticker.decideForRunningStrategies();
        ticker.decideForRunningStrategies();

        assertThat(detail(strategyId).get("decisions")).hasSize(1);
        assertThat(orders()).hasSize(1);
    }

    @Test
    void noOrderLeavesOutsideTheSession() {
        String strategyId = started();
        engine.thenAnswer(buyAt(MONDAY, false));

        ticker.decideForRunningStrategies();

        assertThat(detail(strategyId).get("decisions")).isEmpty();
        assertThat(orders()).isEmpty();
    }

    @Test
    void aHoldDecisionPlacesNothing() {
        String strategyId = started();
        engine.thenAnswer(
                new LiveAnswer(MONDAY, new BigDecimal("100"), "HOLD", "Aucune condition.", BigDecimal.ZERO, true));

        ticker.decideForRunningStrategies();

        assertThat(detail(strategyId).get("decisions").get(0).get("action").asString())
                .isEqualTo("HOLD");
        assertThat(orders()).isEmpty();
    }

    @Test
    void aRefusedOrderIsWrittenWithItsReasonAndTheStrategyGoesOn() {
        String strategyId = started();
        engine.thenAnswer(
                new LiveAnswer(MONDAY, new BigDecimal("100"), "SELL", "Vendu parce que…", new BigDecimal("5"), true));

        ticker.decideForRunningStrategies();

        JsonNode detail = detail(strategyId);
        JsonNode decision = detail.get("decisions").get(0);
        assertThat(decision.get("orderId").isNull()).isTrue();
        assertThat(decision.get("refusal").asString()).isNotBlank();
        assertThat(detail.get("strategy").get("status").asString()).isEqualTo("RUNNING");
    }

    @Test
    void aRiskLimitStopsAStrategyAsItStopsAPerson() {
        String strategyId = started();
        engine.thenAnswer(new LiveAnswer(MONDAY, new BigDecimal("100"), "BUY", BECAUSE, new BigDecimal("65"), true));

        ticker.decideForRunningStrategies();

        assertThat(detail(strategyId).get("decisions").get(0).get("refusal").asString())
                .startsWith("Ordre refusé. Bloqué : AAPL");
        assertThat(orders()).isEmpty();
    }

    @Test
    void tooLittleCapitalForALotIsSaid() {
        String strategyId = started();
        engine.thenAnswer(new LiveAnswer(MONDAY, new BigDecimal("100"), "BUY", BECAUSE, BigDecimal.ZERO, true));

        ticker.decideForRunningStrategies();

        assertThat(detail(strategyId).get("decisions").get(0).get("refusal").asString())
                .contains("lot entier");
        assertThat(orders()).isEmpty();
    }

    @Test
    void theSaleUsesWhatTheStrategyBought() {
        String strategyId = started();
        model.thenFill("AAPL", "100", "1.00");
        engine.thenAnswer(buyAt(MONDAY, true));
        ticker.decideForRunningStrategies();
        model.thenFill("AAPL", "120", "2.00");
        engine.thenAnswer(
                new LiveAnswer(TUESDAY, new BigDecimal("120"), "SELL", "Vendu parce que…", new BigDecimal("5"), true));

        ticker.decideForRunningStrategies();

        JsonNode strategy = detail(strategyId).get("strategy");
        assertThat(new BigDecimal(strategy.get("heldQuantity").asString())).isEqualByComparingTo("0");
        // 499 + 5 × 120 − 2 de frais
        assertThat(new BigDecimal(strategy.get("cash").asString())).isEqualByComparingTo("1097");
    }

    @Test
    void aStoppedStrategyNoLongerDecidesAndKeepsItsPosition() {
        String strategyId = started();
        model.thenFill("AAPL", "100", "1.00");
        engine.thenAnswer(buyAt(MONDAY, true));
        ticker.decideForRunningStrategies();

        assertThat(api.post("/api/v1/live-strategies/" + strategyId + "/stop", Map.of(), trader))
                .hasStatusOk();
        engine.thenAnswer(buyAt(TUESDAY, true));
        ticker.decideForRunningStrategies();

        JsonNode detail = detail(strategyId);
        assertThat(detail.get("strategy").get("status").asString()).isEqualTo("STOPPED");
        assertThat(detail.get("decisions")).hasSize(1);
        assertThat(api.body(api.get("/api/v1/portfolios/" + portfolio + "/positions", trader)))
                .hasSize(1);
    }

    @Test
    void theGapComparesTheMarchToTheSamePeriodBacktest() {
        String strategyId = started();
        model.thenFill("AAPL", "100", "1.00");
        engine.thenAnswer(buyAt(MONDAY, true));
        ticker.decideForRunningStrategies();
        engine.thenReplay(new SamePeriodBacktest(TUESDAY, new BigDecimal("110"), new BigDecimal("1060"), 0.06, 1));

        JsonNode gap = detail(strategyId).get("gap");

        // Marche réelle : 499 + 5 × 110 = 1 049, soit +4,9 % ; backtest +6 % : écart de −1,1 point
        assertThat(new BigDecimal(gap.get("liveValue").asString())).isEqualByComparingTo("1049");
        assertThat(gap.get("liveReturn").asDouble()).isCloseTo(0.049, within(1e-9));
        assertThat(gap.get("gap").asDouble()).isCloseTo(-0.011, within(1e-9));
    }

    @Test
    void beforeAnyClosedSessionThereIsNoGap() {
        assertThat(detail(started()).get("gap").isNull()).isTrue();
    }

    @Test
    void anEngineOutageOnlyPostponesTheDecision() {
        String strategyId = started();
        engine.setUnavailable(true);

        ticker.decideForRunningStrategies();

        engine.setUnavailable(false);
        assertThat(detail(strategyId).get("decisions")).isEmpty();
    }

    @Test
    void oneStrategyAtATimeOnAnInstrument() {
        started();

        MvcTestResult second = start(portfolio, "s2");

        assertThat(second).hasStatus(409);
        assertThat(api.body(second).get("code").asString()).isEqualTo("LIVE_STRATEGY_EXISTS");
    }

    @Test
    void anUnknownStrategyIsNotFound() {
        assertThat(start(portfolio, "absente")).hasStatus(404);
    }

    @Test
    void nobodyElseSeesOrStopsAStrategy() {
        String strategyId = started();
        String stranger = api.login(api.registerVerifiedClient("direct-tiers", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get("/api/v1/live-strategies/" + strategyId, stranger)).hasStatus(404);
        assertThat(api.post("/api/v1/live-strategies/" + strategyId + "/stop", Map.of(), stranger))
                .hasStatus(404);
    }
}
