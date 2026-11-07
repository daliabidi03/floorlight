package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.PriceChanged;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.RecordingOrderUpdates;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.WaitReason;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Stop-loss, take-profit et stop suiveur (RSK-03, TRD-03), sur une vraie base : posés sur une
 * position ou avec un ordre d'achat, déclenchés automatiquement par un nouveau cours. Sur Microsoft,
 * qu'aucun autre test n'utilise.
 */
@IntegrationTest
class ProtectionsIntegrationTest {

    private static final String SYMBOL = "MSFT";
    private static final Duration PATIENCE = Duration.ofSeconds(5);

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
    private ApplicationEventPublisher events;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private RecordingOrderUpdates orderUpdates;

    private ApiClient api;
    private String trader;
    private String portfolioId;

    @BeforeEach
    void openADollarPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("protections", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, SYMBOL, "100");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Protégé", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    @AfterEach
    void restoreTheModel() {
        model.reset();
    }

    private MvcTestResult order(String side, String quantity, Map<String, String> protection) {
        Map<String, String> body = new HashMap<>(Map.of(
                "portfolioId", portfolioId,
                "symbol", SYMBOL,
                "side", side,
                "orderType", "MARKET",
                "quantity", quantity,
                "timeInForce", "GTC"));
        body.putAll(protection);
        return api.post(
                "/api/v1/orders",
                body,
                trader,
                "Idempotency-Key",
                UUID.randomUUID().toString());
    }

    private MvcTestResult protect(Map<String, String> levels) {
        Map<String, String> body = new HashMap<>(Map.of("portfolioId", portfolioId, "symbol", SYMBOL));
        body.putAll(levels);
        return api.put("/api/v1/protections", body, trader);
    }

    private JsonNode liveProtections() {
        return api.body(api.get("/api/v1/protections?portfolioId=" + portfolioId, trader));
    }

    /** Un nouveau cours, comme s'il venait de market-engine : cache, puis événement. */
    private void newPrice(String price) {
        MarketQuotes.publish(quotes, SYMBOL, price);
        events.publishEvent(new PriceChanged(SYMBOL, new BigDecimal(price), Instant.now()));
    }

    /** Attend l'ordre de vente automatique de cette source, exécuté. */
    private Optional<JsonNode> automaticSale(String source) throws InterruptedException {
        Instant deadline = Instant.now().plus(PATIENCE);
        while (Instant.now().isBefore(deadline)) {
            for (JsonNode order : api.body(api.get("/api/v1/orders?portfolioId=" + portfolioId, trader))) {
                if (order.get("source").asString().equals(source)
                        && order.get("status").asString().equals("FILLED")) {
                    return Optional.of(order);
                }
            }
            Thread.sleep(50);
        }
        return Optional.empty();
    }

    @Test
    void theCoachSaysThatTheStopLossClosedThePosition() throws InterruptedException {
        order("BUY", "10", Map.of());
        assertThat(protect(Map.of("stopLossPrice", "95"))).hasStatusOk();

        newPrice("94.50");

        assertThat(automaticSale("STOP_LOSS")).isPresent();
        JsonNode debrief = api.body(api.get("/api/v1/portfolios/" + portfolioId + "/debrief", trader));
        JsonNode position = debrief.get("positions").get(0);
        assertThat(position.get("exitSource").asString()).isEqualTo("STOP_LOSS");
        assertThat(position.get("hasStopLoss").asBoolean()).isTrue();
        assertThat(new BigDecimal(position.get("realizedPnl").asString()).signum())
                .isNegative();
    }

    @Test
    void aStopLossSellsTheWholePositionWhenThePriceFallsToIt() throws InterruptedException {
        order("BUY", "10", Map.of());
        assertThat(protect(Map.of("stopLossPrice", "95"))).hasStatusOk();

        newPrice("96");
        newPrice("94.50");

        Optional<JsonNode> sale = automaticSale("STOP_LOSS");
        assertThat(sale).hasValueSatisfying(order -> {
            assertThat(order.get("side").asString()).isEqualTo("SELL");
            assertThat(order.get("quantity").asString()).isEqualTo("10");
            assertThat(order.get("averageFillPrice").asString()).isEqualTo("94.5");
        });
        assertThat(liveProtections()).isEmpty();
        assertThat(api.body(api.get("/api/v1/portfolios/" + portfolioId + "/positions", trader)))
                .isEmpty();
        // TRD-03 : la vente automatique est au journal et annoncée en direct au propriétaire
        JsonNode journal = api.body(api.get("/api/v1/portfolios/" + portfolioId + "/transactions", trader));
        assertThat(journal).anySatisfy(line -> {
            assertThat(line.get("kind").asString()).isEqualTo("SELL");
            assertThat(line.get("symbol").asString()).isEqualTo(SYMBOL);
            assertThat(line.get("amount").asString()).isEqualTo("945.00");
        });
        UUID saleId = UUID.fromString(sale.orElseThrow().get("id").asString());
        await(() -> orderUpdates.hasAnnounced(saleId, OrderStatus.FILLED));
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT triggered_by FROM core.protections WHERE portfolio_id = ?::uuid",
                        String.class,
                        portfolioId))
                .isEqualTo("STOP_LOSS");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'PROTECTION_TRIGGERED'"
                                + " AND details ->> 'symbol' = 'MSFT' AND details ->> 'orderId' = ?",
                        Integer.class,
                        sale.orElseThrow().get("id").asString()))
                .isEqualTo(1);
    }

    @Test
    void aTrailingStopFollowsTheHighestPriceBeforeSelling() throws InterruptedException {
        // 5 % : seuil 95 au départ (100) ; plus haut 110 → seuil 104,50 ; 105 ne vend pas, 104 vend
        order("BUY", "10", Map.of());
        protect(Map.of("trailingPercent", "0.05"));

        newPrice("110");
        await(() -> liveProtections().get(0).get("trailingStopPrice").asString().equals("104.5"));
        newPrice("105");
        newPrice("104");

        assertThat(automaticSale("TRAILING_STOP")).isPresent();
    }

    @Test
    void aTakeProfitPlacedWithTheBuyStartsWithItsExecution() throws InterruptedException {
        JsonNode buy = api.body(order("BUY", "10", Map.of("takeProfitPrice", "120")));
        assertThat(buy.get("status").asString()).isEqualTo("FILLED");
        JsonNode protection = liveProtections().get(0);
        assertThat(protection.get("status").asString()).isEqualTo("ACTIVE");
        assertThat(protection.get("takeProfitPrice").asString()).isEqualTo("120");

        newPrice("121");

        assertThat(automaticSale("TAKE_PROFIT"))
                .hasValueSatisfying(sale ->
                        assertThat(sale.get("averageFillPrice").asString()).isEqualTo("121"));
    }

    @Test
    void aSecondProtectedBuyReplacesTheLiveProtectionOfThePosition() {
        // Trouvé par le rejeu des clients de démonstration (ADR-017) : la nouvelle protection était
        // écrite avant la clôture de l'ancienne, et l'index « une seule vivante » refusait l'ordre
        JsonNode first = api.body(order("BUY", "10", Map.of("stopLossPrice", "90")));
        assertThat(first.get("status").asString()).isEqualTo("FILLED");

        MvcTestResult second = order("BUY", "5", Map.of("stopLossPrice", "92", "takeProfitPrice", "130"));

        assertThat(second).hasStatus(HttpStatus.CREATED);
        JsonNode live = liveProtections();
        assertThat(live).hasSize(1);
        assertThat(live.get(0).get("stopLossPrice").asString()).isEqualTo("92");
        assertThat(live.get(0).get("takeProfitPrice").asString()).isEqualTo("130");
    }

    @Test
    void aProtectionWaitsForAPendingBuyAndEndsWithItsCancellation() {
        model.thenWait(SYMBOL, WaitReason.MARKET_CLOSED);
        JsonNode buy = api.body(order("BUY", "10", Map.of("stopLossPrice", "90")));
        assertThat(buy.get("status").asString()).isEqualTo("PENDING");
        assertThat(liveProtections().get(0).get("status").asString()).isEqualTo("WAITING_FOR_POSITION");

        api.post("/api/v1/orders/" + buy.get("id").asString() + "/cancel", Map.of(), trader);

        assertThat(liveProtections()).isEmpty();
    }

    @Test
    void aPositionSoldByHandEndsItsProtection() {
        order("BUY", "10", Map.of());
        protect(Map.of("stopLossPrice", "90"));
        order("SELL", "10", Map.of());

        newPrice("99");

        await(() -> liveProtections().isEmpty());
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT status_detail FROM core.protections WHERE portfolio_id = ?::uuid",
                        String.class,
                        portfolioId))
                .isEqualTo("La position est fermée.");
    }

    @Test
    void aProtectionNeedsAnOpenPositionAndSensibleLevels() {
        MvcTestResult withoutPosition = protect(Map.of("stopLossPrice", "95"));
        assertThat(api.body(withoutPosition).get("code").asString()).isEqualTo("NO_OPEN_POSITION");

        order("BUY", "10", Map.of());
        assertThat(api.body(protect(Map.of("stopLossPrice", "101"))).get("code").asString())
                .isEqualTo("STOP_LOSS_ABOVE_PRICE");
        assertThat(api.body(protect(Map.of("trailingPercent", "0.8")))
                        .get("code")
                        .asString())
                .isEqualTo("TRAILING_OUT_OF_RANGE");
        assertThat(api.body(order("SELL", "5", Map.of("stopLossPrice", "90")))
                        .get("code")
                        .asString())
                .isEqualTo("PROTECTION_ON_SELL");
    }

    private static void await(BooleanSupplier condition) {
        Instant deadline = Instant.now().plus(PATIENCE);
        while (!condition.getAsBoolean()) {
            assertThat(Instant.now()).as("condition attendue avant 5 s").isBefore(deadline);
            try {
                Thread.sleep(50);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException(interrupted);
            }
        }
    }
}
