package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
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

/**
 * Historique des transactions (TRD-05) : deux portefeuilles en dollars ; dans « Principal », 10 Apple
 * achetées à 100, 5 Microsoft à 400, 4 Apple vendues ; dans « Second », 2 Apple achetées par un ordre
 * à cours limité. Cinq exécutions en tout, dans cet ordre.
 */
@IntegrationTest
class ExecutionHistoryIntegrationTest {

    private static final String HISTORY = "/api/v1/executions";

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
    private String main;
    private String second;

    @BeforeEach
    void tradeInTwoPortfolios() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("historique", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        MarketQuotes.publish(quotes, "MSFT", "400");
        main = open("Principal");
        second = open("Second");
        trade(main, "AAPL", "BUY", "10", null);
        trade(main, "MSFT", "BUY", "5", null);
        trade(main, "AAPL", "SELL", "4", null);
        trade(second, "AAPL", "BUY", "2", "105");
    }

    private String open(String name) {
        return api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", name, "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    private void trade(String portfolioId, String symbol, String side, String quantity, String limitPrice) {
        Map<String, Object> order = new HashMap<>(Map.of(
                "portfolioId", portfolioId,
                "symbol", symbol,
                "side", side,
                "orderType", limitPrice == null ? "MARKET" : "LIMIT",
                "quantity", quantity,
                "timeInForce", "GTC"));
        if (limitPrice != null) {
            order.put("limitPrice", limitPrice);
        }
        assertThat(api.post(
                        "/api/v1/orders",
                        order,
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private JsonNode history(String query) {
        MvcTestResult result = api.get(HISTORY + query, trader);
        assertThat(result).hasStatusOk();
        return api.body(result);
    }

    private static List<String> symbolsAndSides(JsonNode page) {
        return page.get("items")
                .valueStream()
                .map(item ->
                        item.get("symbol").asString() + " " + item.get("side").asString())
                .toList();
    }

    @Test
    void allPortfoliosNewestFirstByDefault() {
        JsonNode page = history("");

        assertThat(page.get("totalCount").asLong()).isEqualTo(4);
        assertThat(symbolsAndSides(page)).containsExactly("AAPL BUY", "AAPL SELL", "MSFT BUY", "AAPL BUY");
        JsonNode latest = page.get("items").get(0);
        assertThat(latest.get("portfolioId").asString()).isEqualTo(second);
        assertThat(latest.get("orderType").asString()).isEqualTo("LIMIT");
        assertThat(latest.get("source").asString()).isEqualTo("MANUAL");
        assertThat(latest.get("notional").asString()).isEqualTo("200");
        assertThat(latest.get("currency").asString()).isEqualTo("USD");
    }

    @Test
    void filtersCombinePortfolioInstrumentSideAndType() {
        assertThat(symbolsAndSides(history("?portfolioId=" + main + "&symbol=AAPL&side=SELL")))
                .containsExactly("AAPL SELL");
        assertThat(symbolsAndSides(history("?orderType=LIMIT"))).containsExactly("AAPL BUY");
        assertThat(history("?portfolioId=" + main + "&orderType=LIMIT").get("items"))
                .isEmpty();
    }

    @Test
    void aPeriodKeepsOnlyItsExecutions() {
        Instant tomorrow = Instant.now().plus(1, ChronoUnit.DAYS);
        Instant yesterday = Instant.now().minus(1, ChronoUnit.DAYS);

        assertThat(history("?from=" + yesterday + "&to=" + tomorrow)
                        .get("totalCount")
                        .asLong())
                .isEqualTo(4);
        assertThat(history("?from=" + tomorrow).get("items")).isEmpty();
        MvcTestResult reversed = api.get(HISTORY + "?from=" + tomorrow + "&to=" + yesterday, trader);
        assertThat(reversed).hasStatus(400);
        assertThat(api.body(reversed).get("code").asString()).isEqualTo("INVALID_PERIOD");
    }

    @Test
    void sortedByAmountAndPaged() {
        // Montants : 1 000 (10 × 100), 2 000 (5 × 400), 400 (4 × 100), 200 (2 × 100)
        JsonNode first = history("?sort=NOTIONAL&isAscending=true&size=3");
        JsonNode last = history("?sort=NOTIONAL&isAscending=true&size=3&page=1");

        assertThat(first.get("items")
                        .valueStream()
                        .map(item -> item.get("notional").asString()))
                .containsExactly("200", "400", "1000");
        assertThat(last.get("items")
                        .valueStream()
                        .map(item -> item.get("notional").asString()))
                .containsExactly("2000");
        assertThat(last.get("page").asInt()).isEqualTo(1);
        assertThat(last.get("totalCount").asLong()).isEqualTo(4);
    }

    @Test
    void eachClientSeesOnlyTheirOwnTransactions() {
        String stranger = api.login(api.registerVerifiedClient("voisine", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.body(api.get(HISTORY, stranger)).get("totalCount").asLong())
                .isZero();
        MvcTestResult foreign = api.get(HISTORY + "?portfolioId=" + main, stranger);
        assertThat(foreign).hasStatus(404);
        assertThat(api.body(foreign).get("code").asString()).isEqualTo("PORTFOLIO_NOT_FOUND");
    }

    @Test
    void invalidParametersAreRefused() {
        assertThat(api.get(HISTORY + "?size=5001", trader)).hasStatus(400);
        assertThat(api.get(HISTORY + "?symbol=aapl;drop", trader)).hasStatus(400);
        assertThat(api.get(HISTORY + "?sort=PASSWORD", trader)).hasStatus(400);
    }
}
