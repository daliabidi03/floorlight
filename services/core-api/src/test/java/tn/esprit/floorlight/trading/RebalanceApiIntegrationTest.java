package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;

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

/** Rééquilibrage sur une vraie base (IA-PRD-02) : la vérification, puis les ordres du circuit normal. */
@IntegrationTest
class RebalanceApiIntegrationTest {

    private static final String PORTFOLIOS = "/api/v1/portfolios";
    private static final String COMMISSION = "1";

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
    void holdTwoLines() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("reeq", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        MarketQuotes.publish(quotes, "MSFT", "50");
        MvcTestResult opened = api.post(
                PORTFOLIOS,
                Map.of("name", "Réé " + UUID.randomUUID(), "referenceCurrency", "USD", "initialCapital", "100000"),
                trader);
        portfolioId = api.body(opened).get("id").asString();
        buy("AAPL", "100", "70");
        buy("MSFT", "50", "60");
    }

    @AfterEach
    void restoreTheModel() {
        model.reset();
    }

    private void buy(String symbol, String price, String quantity) {
        model.thenFill(symbol, price, COMMISSION);
        MvcTestResult bought = api.post(
                "/api/v1/orders",
                Map.of(
                        "portfolioId",
                        portfolioId,
                        "symbol",
                        symbol,
                        "side",
                        "BUY",
                        "orderType",
                        "MARKET",
                        "quantity",
                        quantity,
                        "timeInForce",
                        "GTC"),
                trader,
                "Idempotency-Key",
                UUID.randomUUID().toString());
        assertThat(bought).hasStatus(201);
    }

    private static Map<String, Object> targets(String apple, String microsoft) {
        return Map.of(
                "targets",
                List.of(Map.of("symbol", "AAPL", "weight", apple), Map.of("symbol", "MSFT", "weight", microsoft)));
    }

    private JsonNode position(String symbol) {
        JsonNode positions = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/positions?status=OPEN", trader));
        for (JsonNode position : positions) {
            if (position.get("symbol").asString().equals(symbol)) {
                return position;
            }
        }
        throw new AssertionError("position absente : " + symbol);
    }

    @Test
    void thePreviewListsTheOrdersAtTheLatestPricesAndPlacesNothing() {
        // 7 000 + 3 000 investis. Viser 50 / 50 : vendre 20 AAPL à 100, acheter 40 MSFT à 50.
        MvcTestResult preview =
                api.post(PORTFOLIOS + "/" + portfolioId + "/rebalance-previews", targets("0.5", "0.5"), trader);

        assertThat(preview).hasStatus(200);
        JsonNode orders = api.body(preview).get("orders");
        assertThat(orders).hasSize(2);
        assertThat(orders.get(0).get("symbol").asString()).isEqualTo("AAPL");
        assertThat(orders.get(0).get("side").asString()).isEqualTo("SELL");
        assertThat(orders.get(0).get("quantity").decimalValue()).isEqualByComparingTo("20");
        assertThat(orders.get(1).get("side").asString()).isEqualTo("BUY");
        assertThat(orders.get(1).get("quantity").decimalValue()).isEqualByComparingTo("40");
        assertThat(position("AAPL").get("quantity").asString()).isEqualTo("70");
    }

    @Test
    void applyingPlacesEachOrderOnceEvenIfTheRequestIsRepeated() {
        model.thenFill("AAPL", "100", COMMISSION);
        model.thenFill("MSFT", "50", COMMISSION);
        String key = UUID.randomUUID().toString();
        String route = PORTFOLIOS + "/" + portfolioId + "/rebalances";

        MvcTestResult first = api.post(route, targets("0.5", "0.5"), trader, "Idempotency-Key", key);

        assertThat(first).hasStatus(201);
        JsonNode results = api.body(first).get("results");
        assertThat(results).hasSize(2);
        assertThat(results.get(0).get("status").asString()).isEqualTo("FILLED");
        assertThat(results.get(1).get("status").asString()).isEqualTo("FILLED");
        assertThat(position("AAPL").get("quantity").asString()).isEqualTo("50");
        assertThat(position("MSFT").get("quantity").asString()).isEqualTo("100");

        // La même demande, renvoyée : le portefeuille est à sa cible, rien ne repart
        assertThat(api.post(route, targets("0.5", "0.5"), trader, "Idempotency-Key", key))
                .hasStatus(201);
        assertThat(position("AAPL").get("quantity").asString()).isEqualTo("50");
    }

    @Test
    void anOutdatedProposalIsRefusedWithAnExplanation() {
        MvcTestResult refused = api.post(
                PORTFOLIOS + "/" + portfolioId + "/rebalance-previews",
                Map.of("targets", List.of(Map.of("symbol", "AAPL", "weight", "1"))),
                trader);

        assertThat(refused).hasStatus(422);
        assertThat(api.body(refused).get("code").asString()).isEqualTo("REBALANCE_OUTDATED");
    }

    @Test
    void anotherPortfolioDoesNotExistForThisAccount() {
        MvcTestResult unknown =
                api.post(PORTFOLIOS + "/" + UUID.randomUUID() + "/rebalance-previews", targets("0.5", "0.5"), trader);

        assertThat(unknown).hasStatus(404);
    }

    @Test
    void weightsOutsideZeroAndOneAreInvalid() {
        MvcTestResult refused =
                api.post(PORTFOLIOS + "/" + portfolioId + "/rebalance-previews", targets("1.5", "-0.5"), trader);

        assertThat(refused).hasStatus(400);
    }
}
