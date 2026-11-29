package tn.esprit.floorlight.trading;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.trading.application.OrderOwner;
import tn.esprit.floorlight.trading.application.OrderService;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.TimeInForce;
import tn.esprit.floorlight.trading.domain.WaitReason;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ordres sur une vraie base (TRD-01 à TRD-04, SEC-04, ADR-002 D6) : exécution, liquidités, position
 * et journal écrits ensemble ; P&L calculé à la main en deux devises ; aucune double dépense.
 */
@IntegrationTest
class OrderApiIntegrationTest {

    private static final String ORDERS = "/api/v1/orders";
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

    @Autowired
    private OrderService orderService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private ApiClient api;
    private String trader;

    @BeforeEach
    void openATraderSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("ordres", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        MarketQuotes.publish(quotes, "EURUSD", "1.10");
        MarketQuotes.publish(quotes, "SPX", "7700");
    }

    @AfterEach
    void restoreTheModel() {
        model.reset();
    }

    private String openPortfolio(String currency, String capital) {
        MvcTestResult opened = api.post(
                PORTFOLIOS,
                Map.of(
                        "name",
                        "Trading " + UUID.randomUUID(),
                        "referenceCurrency",
                        currency,
                        "initialCapital",
                        capital),
                trader);
        return api.body(opened).get("id").asString();
    }

    private MvcTestResult place(String portfolioId, String side, String symbol, String quantity, String key) {
        return api.post(
                ORDERS,
                Map.of(
                        "portfolioId", portfolioId,
                        "symbol", symbol,
                        "side", side,
                        "orderType", "MARKET",
                        "quantity", quantity,
                        "timeInForce", "DAY"),
                trader,
                "Idempotency-Key",
                key);
    }

    private JsonNode placed(String portfolioId, String side, String symbol, String quantity) {
        MvcTestResult result =
                place(portfolioId, side, symbol, quantity, UUID.randomUUID().toString());
        assertThat(result).hasStatus(201);
        return api.body(result);
    }

    private JsonNode portfolio(String id) {
        return api.body(api.get(PORTFOLIOS + "/" + id, trader));
    }

    @Test
    void aMarketBuyDebitsTheCashAndOpensAPositionWithItsJournalLines() {
        String portfolioId = openPortfolio("USD", "10000");
        model.thenFill("AAPL", "100.07", "1.0007");

        JsonNode order = placed(portfolioId, "BUY", "AAPL", "10");

        assertThat(order.get("status").asString()).isEqualTo("FILLED");
        assertThat(order.get("averageFillPrice").asString()).isEqualTo("100.07");
        // 10 × 100,07 = 1 000,70 ; frais 1,0007 → 1,00 USD ; reste 10 000 − 1 000,70 − 1,00
        assertThat(portfolio(portfolioId).get("cash").asString()).isEqualTo("8998.30");
        JsonNode positions = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/positions", trader));
        assertThat(positions).hasSize(1);
        assertThat(positions.get(0).get("quantity").asString()).isEqualTo("10");
        assertThat(positions.get(0).get("costBasis").asString()).isEqualTo("1001.70");
        JsonNode journal = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/transactions", trader));
        assertThat(journal).hasSize(3);
        assertThat(journal.get(1).get("kind").asString()).isEqualTo("BUY");
        assertThat(journal.get(1).get("amount").asString()).isEqualTo("-1000.70");
        assertThat(journal.get(2).get("kind").asString()).isEqualTo("FEE");
        assertThat(journal.get(2).get("amount").asString()).isEqualTo("-1.00");
        JsonNode executions = api.body(api.get(ORDERS + "/" + order.get("id").asString() + "/executions", trader));
        assertThat(executions.get(0).get("modelVersion").asString()).isEqualTo(ScriptedExecutionModel.MODEL_VERSION);
    }

    /**
     * Exemple calculé à la main (docs/formules.md, F-TRD-01, F-TRD-08, F-TRD-09) : portefeuille en
     * euros, Apple cotée en dollars.
     *
     * <ul>
     *   <li>EUR/USD = 1,10 : 1 USD = 1 / 1,10 = 0,909 090 909 1 EUR. Achat de 10 à 100 USD, frais 1 USD :
     *       909,09 + 0,91 = 910,00 EUR payés ; base de coût 910,00 EUR ;
     *   <li>EUR/USD = 1,00 (le dollar a monté) : vente de 10 à 110 USD, frais 1,10 USD : 1 100,00 − 1,10
     *       = 1 098,90 EUR reçus ; réalisé 1 098,90 − 910,00 = +188,90 EUR, effet de change compris.
     * </ul>
     */
    @Test
    void theProfitOfARoundTripIncludesTheCurrencyEffect() {
        String portfolioId = openPortfolio("EUR", "10000");
        model.thenFill("AAPL", "100", "1");
        placed(portfolioId, "BUY", "AAPL", "10");

        JsonNode afterBuy = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/transactions", trader));
        assertThat(afterBuy.get(1).get("amount").asString()).isEqualTo("-909.09");
        assertThat(afterBuy.get(1).get("instrumentAmount").asString()).isEqualTo("1000");
        assertThat(afterBuy.get(1).get("exchangeRate").asString()).isEqualTo("0.9090909091");
        assertThat(afterBuy.get(1).get("exchangePairs").asString()).isEqualTo("EURUSD");
        assertThat(afterBuy.get(1).get("exchangeRateSource").asString()).isEqualTo("REAL_DELAYED");
        assertThat(afterBuy.get(2).get("amount").asString()).isEqualTo("-0.91");

        MarketQuotes.publish(quotes, "EURUSD", "1.00");
        MarketQuotes.publish(quotes, "AAPL", "110");
        model.thenFill("AAPL", "110", "1.10");
        placed(portfolioId, "SELL", "AAPL", "10");

        JsonNode summary = portfolio(portfolioId);
        assertThat(summary.get("cash").asString()).isEqualTo("10188.90");
        assertThat(summary.get("profitSinceStart").asString()).isEqualTo("188.90");
        assertThat(summary.get("openPositionCount").asInt()).isZero();
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT realized_pnl FROM core.positions WHERE portfolio_id = ?::uuid",
                        BigDecimal.class,
                        portfolioId))
                .isEqualByComparingTo("188.90");
        // Le résultat de la vente est gardé avec son mouvement (V83, EXT-89) ; vide pour l'achat
        JsonNode journal = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/transactions", trader));
        for (JsonNode line : journal) {
            if (line.get("kind").asString().equals("BUY")) {
                assertThat(line.get("realizedPnl").isNull()).isTrue();
            }
        }
        JsonNode sale = StreamSupport.stream(journal.spliterator(), false)
                .filter(line -> line.get("kind").asString().equals("SELL"))
                .findFirst()
                .orElseThrow(() -> new AssertionError("la vente manque au journal"));
        assertThat(sale.get("realizedPnl").asString()).isEqualTo("188.90");
    }

    @Test
    void theOpenPositionIsValuedAtTheLastPriceConverted() {
        String portfolioId = openPortfolio("EUR", "10000");
        model.thenFill("AAPL", "100", "0");
        placed(portfolioId, "BUY", "AAPL", "10");

        MarketQuotes.publish(quotes, "AAPL", "121");

        // 10 × 121 USD × 0,909 090 909 1 = 1 100,00 EUR ; base 909,09 → latent +190,91 EUR
        JsonNode position = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/positions", trader))
                .get(0);
        assertThat(position.get("marketValue").asString()).isEqualTo("1100.00");
        assertThat(position.get("unrealizedPnl").asString()).isEqualTo("190.91");
        JsonNode summary = portfolio(portfolioId);
        assertThat(summary.get("investedValue").asString()).isEqualTo("1100.00");
        assertThat(summary.get("totalValue").asString()).isEqualTo("10190.91");
        assertThat(summary.get("isValuationComplete").asBoolean()).isTrue();
    }

    /**
     * Analyse d'un ordre (EXT-76, F-TRD-15) : 10 achetés à 100, 5 vendus à 110 avec leur raison ;
     * réalisé (110 − 100) × 5 = 50 USD avant frais.
     */
    @Test
    void anOrderIsExplainedWithItsReasonItsResultAndItsPosition() {
        String portfolioId = openPortfolio("USD", "10000");
        model.thenFill("AAPL", "100", "1");
        placed(portfolioId, "BUY", "AAPL", "10");
        model.thenFill("AAPL", "110", "0.55");
        MvcTestResult sold = api.post(
                ORDERS,
                Map.of(
                        "portfolioId", portfolioId,
                        "symbol", "AAPL",
                        "side", "SELL",
                        "orderType", "MARKET",
                        "quantity", "5",
                        "timeInForce", "DAY",
                        "note", "  Prendre la moitié du gain.  "),
                trader,
                "Idempotency-Key",
                UUID.randomUUID().toString());
        assertThat(sold).hasStatus(201);
        String saleId = api.body(sold).get("id").asString();

        JsonNode analysis = api.body(api.get(ORDERS + "/" + saleId + "/analysis", trader));

        assertThat(analysis.get("order").get("note").asString()).isEqualTo("Prendre la moitié du gain.");
        assertThat(analysis.get("reason").asString()).isEqualTo("Prendre la moitié du gain.");
        assertThat(analysis.get("isReasonWritten").asBoolean()).isTrue();
        assertThat(analysis.get("currency").asString()).isEqualTo("USD");
        JsonNode result = analysis.get("result");
        assertThat(result.get("kind").asString()).isEqualTo("REALIZED");
        assertThat(new BigDecimal(result.get("entryPrice").asString())).isEqualByComparingTo("100");
        assertThat(new BigDecimal(result.get("grossAmount").asString())).isEqualByComparingTo("50");
        assertThat(new BigDecimal(result.get("netAmount").asString())).isEqualByComparingTo("49.45");
        assertThat(analysis.get("trades")).hasSize(2);
        String stranger = api.login(api.registerVerifiedClient("curieux", "Curieux"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        assertThat(api.get(ORDERS + "/" + saleId + "/analysis", stranger)).hasStatus(404);
    }

    @Test
    void theSameKeySentTwiceCreatesOneOrderAndSpendsOnce() {
        String portfolioId = openPortfolio("USD", "10000");
        String key = UUID.randomUUID().toString();

        JsonNode first = api.body(place(portfolioId, "BUY", "AAPL", "10", key));
        JsonNode second = api.body(place(portfolioId, "BUY", "AAPL", "10", key));

        assertThat(second.get("id").asString()).isEqualTo(first.get("id").asString());
        assertThat(portfolio(portfolioId).get("cash").asString()).isEqualTo("9000.00");
        assertThat(model.queries()).hasSize(1);
    }

    @Test
    void aKeyReusedForAnotherOrderIsRefused() {
        String portfolioId = openPortfolio("USD", "10000");
        String key = UUID.randomUUID().toString();
        place(portfolioId, "BUY", "AAPL", "10", key);

        MvcTestResult other = place(portfolioId, "BUY", "AAPL", "11", key);

        assertThat(other).hasStatus(422);
        assertThat(api.body(other).get("code").asString()).isEqualTo("IDEMPOTENCY_KEY_REUSED");
    }

    /**
     * Deux ordres simultanés sur le même portefeuille (SEC-04, ADR-002 D6) : chacun coûte 7 500 USD sur
     * 10 000. Les deux sont calculés en même temps ; le verrou du portefeuille les fait passer l'un
     * après l'autre : le premier est exécuté, le second refusé faute de liquidités.
     */
    @Test
    void twoSimultaneousOrdersNeverSpendTheSameCashTwice() throws Exception {
        String portfolioId = openPortfolio("USD", "10000");
        UUID ownerId = UUID.fromString(
                api.body(api.get("/api/v1/me", trader)).get("id").asString());
        CountDownLatch bothCalculated = new CountDownLatch(2);
        for (int order = 0; order < 2; order++) {
            model.then("AAPL", query -> {
                bothCalculated.countDown();
                awaitQuietly(bothCalculated);
                return ScriptedExecutionModel.fill(query, query.quantity(), new BigDecimal("250"), BigDecimal.ZERO);
            });
        }
        OrderTicket ticket = new OrderTicket(
                "AAPL", OrderSide.BUY, OrderType.MARKET, new BigDecimal("30"), null, null, TimeInForce.DAY);
        OrderOwner owner = new OrderOwner(ownerId, Set.of("TRADER"));
        ExecutorService threads = Executors.newFixedThreadPool(2);
        try {
            Future<Order> first = threads.submit(() -> orderService.place(
                    owner, UUID.fromString(portfolioId), ticket, UUID.randomUUID(), Optional.empty()));
            Future<Order> second = threads.submit(() -> orderService.place(
                    owner, UUID.fromString(portfolioId), ticket, UUID.randomUUID(), Optional.empty()));
            List<OrderStatus> statuses = List.of(
                    first.get(10, TimeUnit.SECONDS).status(),
                    second.get(10, TimeUnit.SECONDS).status());

            assertThat(statuses).containsExactlyInAnyOrder(OrderStatus.FILLED, OrderStatus.REJECTED);
        } finally {
            threads.shutdownNow();
        }
        assertThat(portfolio(portfolioId).get("cash").asString()).isEqualTo("2500.00");
        JsonNode positions = api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/positions", trader));
        assertThat(positions.get(0).get("quantity").asString()).isEqualTo("30");
        JsonNode rejected = api.body(api.get(ORDERS + "?portfolioId=" + portfolioId, trader));
        Map<String, String> reasons = new HashMap<>();
        rejected.forEach(item -> reasons.put(
                item.get("status").asString(), item.get("statusReason").asString()));
        assertThat(reasons).containsEntry("REJECTED", "INSUFFICIENT_CASH");
    }

    private static void awaitQuietly(CountDownLatch latch) {
        try {
            assertThat(latch.await(5, TimeUnit.SECONDS)).isTrue();
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(interrupted);
        }
    }

    @Test
    void sellingMoreThanHeldIsRefusedBecauseShortSellingIsClosed() {
        String portfolioId = openPortfolio("USD", "10000");
        placed(portfolioId, "BUY", "AAPL", "5");

        MvcTestResult sale =
                place(portfolioId, "SELL", "AAPL", "6", UUID.randomUUID().toString());

        assertThat(sale).hasStatus(422);
        assertThat(api.body(sale).get("code").asString()).isEqualTo("SHORT_SELLING_NOT_OPEN");
        assertThat(api.body(sale).get("detail").asString()).endsWith("vous détenez 5 AAPL.");
    }

    @Test
    void anIndexAQuantityOutsideTheLotAndAnUnknownSymbolAreRefused() {
        String portfolioId = openPortfolio("USD", "10000");

        assertThat(api.body(place(
                                portfolioId,
                                "BUY",
                                "SPX",
                                "1",
                                UUID.randomUUID().toString()))
                        .get("code")
                        .asString())
                .isEqualTo("INSTRUMENT_NOT_TRADABLE");
        assertThat(api.body(place(
                                portfolioId,
                                "BUY",
                                "AAPL",
                                "1.5",
                                UUID.randomUUID().toString()))
                        .get("code")
                        .asString())
                .isEqualTo("QUANTITY_NOT_A_LOT_MULTIPLE");
        assertThat(api.body(place(
                                portfolioId,
                                "BUY",
                                "ZZZ",
                                "1",
                                UUID.randomUUID().toString()))
                        .get("code")
                        .asString())
                .isEqualTo("INSTRUMENT_UNKNOWN");
    }

    @Test
    void anOrderOnAClosedMarketWaitsAndExpiresAtTheCloseOfItsSession() {
        String portfolioId = openPortfolio("USD", "10000");
        model.thenWait("AAPL", WaitReason.MARKET_CLOSED);

        JsonNode order = placed(portfolioId, "BUY", "AAPL", "10");

        assertThat(order.get("status").asString()).isEqualTo("PENDING");
        assertThat(order.get("statusReason").asString()).isEqualTo("MARKET_CLOSED");
        assertThat(order.get("statusDetail").asString()).contains("ouverture");
        assertThat(order.get("expiresAt").isNull()).isFalse();
        assertThat(portfolio(portfolioId).get("cash").asString()).isEqualTo("10000.00");
    }

    @Test
    void aPendingOrderCanBeCancelledOnceOnly() {
        String portfolioId = openPortfolio("USD", "10000");
        model.thenWait("AAPL", WaitReason.MARKET_CLOSED);
        String orderId = placed(portfolioId, "BUY", "AAPL", "10").get("id").asString();

        MvcTestResult cancelled = api.post(ORDERS + "/" + orderId + "/cancel", Map.of(), trader);
        MvcTestResult again = api.post(ORDERS + "/" + orderId + "/cancel", Map.of(), trader);

        assertThat(api.body(cancelled).get("status").asString()).isEqualTo("CANCELLED");
        assertThat(again).hasStatus(409);
        assertThat(api.body(again).get("code").asString()).isEqualTo("ORDER_NOT_ACTIVE");
    }

    /** Toyota : seul ce test l'utilise, car une modification relance l'évaluation en arrière-plan. */
    @Test
    void aStaleVersionCannotModifyAnOrder() {
        String portfolioId = openPortfolio("USD", "10000");
        MarketQuotes.publish(quotes, "7203", "2900");
        MarketQuotes.publish(quotes, "USDJPY", "150");
        model.thenWait("7203", WaitReason.MARKET_CLOSED);
        JsonNode order = placed(portfolioId, "BUY", "7203", "10");
        model.thenWait("7203", WaitReason.MARKET_CLOSED);
        model.thenWait("7203", WaitReason.MARKET_CLOSED);

        MvcTestResult modified = api.patch(
                ORDERS + "/" + order.get("id").asString(),
                Map.of("quantity", "20", "version", order.get("version").asLong()),
                trader);
        MvcTestResult stale = api.patch(
                ORDERS + "/" + order.get("id").asString(),
                Map.of("quantity", "30", "version", order.get("version").asLong()),
                trader);

        assertThat(api.body(modified).get("quantity").asString()).isEqualTo("20");
        assertThat(stale).hasStatus(409);
    }

    @Test
    void anUnavailableExecutionServiceIsExplainedAndNothingIsRecorded() {
        String portfolioId = openPortfolio("USD", "10000");
        model.setUnavailable(true);

        MvcTestResult refused =
                place(portfolioId, "BUY", "AAPL", "10", UUID.randomUUID().toString());

        assertThat(refused).hasStatus(503);
        assertThat(api.body(refused).get("code").asString()).isEqualTo("EXECUTION_UNAVAILABLE");
        assertThat(api.body(api.get(ORDERS + "?portfolioId=" + portfolioId, trader)))
                .isEmpty();
    }

    @Test
    void aResetCancelsActiveOrdersAndRemovesPositions() {
        String portfolioId = openPortfolio("USD", "10000");
        placed(portfolioId, "BUY", "AAPL", "10");
        model.thenWait("AAPL", WaitReason.MARKET_CLOSED);
        String pendingId = placed(portfolioId, "BUY", "AAPL", "5").get("id").asString();

        api.post(PORTFOLIOS + "/" + portfolioId + "/reset", Map.of(), trader);

        JsonNode pending = api.body(api.get(ORDERS + "/" + pendingId, trader));
        assertThat(pending.get("status").asString()).isEqualTo("CANCELLED");
        assertThat(pending.get("statusReason").asString()).isEqualTo("PORTFOLIO_RESET");
        assertThat(api.body(api.get(PORTFOLIOS + "/" + portfolioId + "/positions", trader)))
                .isEmpty();
        assertThat(portfolio(portfolioId).get("cash").asString()).isEqualTo("10000.00");
    }

    @Test
    void anotherUsersOrderDoesNotExistForMe() {
        String portfolioId = openPortfolio("USD", "10000");
        String orderId = placed(portfolioId, "BUY", "AAPL", "1").get("id").asString();
        String neighbour = api.login(api.registerVerifiedClient("voisin-ordres", "Voisin"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get(ORDERS + "/" + orderId, neighbour)).hasStatus(404);
        assertThat(api.get(ORDERS + "?portfolioId=" + portfolioId, neighbour)).hasStatus(404);
    }

    @Test
    void aPreviewConvertsTheEstimatedCostWithoutRecordingAnything() {
        String portfolioId = openPortfolio("EUR", "10000");
        model.thenFill("AAPL", "100", "1");

        JsonNode preview = api.body(api.post(
                ORDERS + "/preview",
                Map.of(
                        "portfolioId", portfolioId,
                        "symbol", "AAPL",
                        "side", "BUY",
                        "orderType", "MARKET",
                        "quantity", "10",
                        "timeInForce", "DAY"),
                trader));

        assertThat(preview.get("price").asString()).isEqualTo("100");
        assertThat(preview.get("settlement").asString()).isEqualTo("909.09");
        assertThat(preview.get("fee").asString()).isEqualTo("0.91");
        assertThat(preview.get("cashAfter").asString()).isEqualTo("9090.00");
        assertThat(preview.get("exchangePairs").asString()).isEqualTo("EURUSD");
        assertThat(api.body(api.get(ORDERS + "?portfolioId=" + portfolioId, trader)))
                .isEmpty();
    }
}
