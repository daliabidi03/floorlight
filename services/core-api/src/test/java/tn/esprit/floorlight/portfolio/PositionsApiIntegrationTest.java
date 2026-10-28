package tn.esprit.floorlight.portfolio;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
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

/** Positions ouvertes et fermées, répartition du portefeuille (UI-03, UI-04), sur une vraie base. */
@IntegrationTest
class PositionsApiIntegrationTest {

    private static final String PORTFOLIOS = "/api/v1/portfolios";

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
    private String portfolioId;

    @BeforeEach
    void openADollarPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("positions", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        MarketQuotes.publish(quotes, "AIR", "100");
        MarketQuotes.publish(quotes, "EURUSD", "1.10");
        portfolioId = api.body(api.post(
                        PORTFOLIOS,
                        Map.of("name", "Répartition", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    @AfterEach
    void restoreTheModel() {
        model.reset();
    }

    private void trade(String side, String symbol, String quantity) {
        MvcTestResult order = api.post(
                "/api/v1/orders",
                Map.of(
                        "portfolioId", portfolioId,
                        "symbol", symbol,
                        "side", side,
                        "orderType", "MARKET",
                        "quantity", quantity,
                        "timeInForce", "DAY"),
                trader,
                "Idempotency-Key",
                UUID.randomUUID().toString());
        assertThat(api.body(order).get("status").asString()).isEqualTo("FILLED");
    }

    private JsonNode positions(String status) {
        return api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/positions?status=" + status, trader));
    }

    @Test
    void anOpenPositionShowsItsLastPriceAndItsUnrealizedResultInPercent() {
        trade("BUY", "AAPL", "10");
        MarketQuotes.publish(quotes, "AAPL", "112");

        JsonNode position = positions("OPEN").get(0);

        // 10 × 112 = 1 120 ; base 1 000 → +120 USD, soit 120 / 1 000 = +12 %
        assertThat(position.get("status").asString()).isEqualTo("OPEN");
        assertThat(position.get("lastPrice").asString()).isEqualTo("112");
        assertThat(position.get("lastPriceSource").asString()).isEqualTo("REAL_DELAYED");
        assertThat(position.get("unrealizedPnl").asString()).isEqualTo("120.00");
        assertThat(position.get("unrealizedPnlRatio").asString()).isEqualTo("0.120000");
    }

    @Test
    void aSoldPositionMovesToTheClosedListWithItsExitPriceAndResult() {
        trade("BUY", "AAPL", "10");
        MarketQuotes.publish(quotes, "AAPL", "105");
        trade("SELL", "AAPL", "10");

        assertThat(positions("OPEN")).isEmpty();
        JsonNode closed = positions("CLOSED").get(0);
        assertThat(closed.get("status").asString()).isEqualTo("CLOSED");
        assertThat(closed.get("closeReason").asString()).isEqualTo("TRADED");
        assertThat(closed.get("averagePrice").asString()).isEqualTo("100");
        assertThat(closed.get("averageExitPrice").asString()).isEqualTo("105");
        assertThat(closed.get("closedQuantity").asString()).isEqualTo("10");
        assertThat(closed.get("realizedPnl").asString()).isEqualTo("50.00");
        assertThat(closed.get("closedAt").isNull()).isFalse();
        assertThat(closed.get("lastPrice").isNull()).isTrue();
    }

    /**
     * Exemple calculé à la main (docs/formules.md, F-TRD-10) : 10 000 USD ; achats de 10 Apple à
     * 100 USD (1 000), de 1 000 EUR/USD à 1,10 (1 100 USD) et de 10 Airbus à 100 EUR (1 000 EUR ×
     * 1,10 = 1 100 USD). Liquidités 6 800 USD.
     *
     * <ul>
     *   <li>par classe : liquidités 6 800 (68 %), actions 2 100 (21 %), devises 1 100 (11 %) ;
     *   <li>par devise : USD 6 800 + 1 000 = 7 800 (78 %) ; EUR 1 100 (Airbus) + 1 100 (EUR/USD :
     *       acheter la paire, c'est détenir des euros) = 2 200 (22 %).
     * </ul>
     */
    @Test
    void theAllocationSplitsTheValueByAssetClassAndByCurrency() {
        trade("BUY", "AAPL", "10");
        trade("BUY", "EURUSD", "1000");
        trade("BUY", "AIR", "10");

        JsonNode allocation = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/allocation", trader));

        assertThat(allocation.get("totalValue").asString()).isEqualTo("10000.00");
        assertThat(slices(allocation.get("byAssetClass")))
                .containsExactly(
                        Map.entry("CASH", "0.6800"), Map.entry("EQUITY", "0.2100"), Map.entry("FOREX", "0.1100"));
        assertThat(slices(allocation.get("byCurrency")))
                .containsExactly(Map.entry("USD", "0.7800"), Map.entry("EUR", "0.2200"));
        assertThat(allocation.get("isValuationComplete").asBoolean()).isTrue();
    }

    @Test
    void aPortfolioWithoutPositionIsAllCash() {
        JsonNode allocation = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/allocation", trader));

        assertThat(slices(allocation.get("byAssetClass"))).containsExactly(Map.entry("CASH", "1.0000"));
        assertThat(slices(allocation.get("byCurrency"))).containsExactly(Map.entry("USD", "1.0000"));
    }

    private static List<Map.Entry<String, String>> slices(JsonNode list) {
        List<Map.Entry<String, String>> entries = new ArrayList<>();
        list.forEach(slice -> entries.add(
                Map.entry(slice.get("key").asString(), slice.get("share").asString())));
        return entries;
    }
}
