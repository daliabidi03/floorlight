package tn.esprit.floorlight.trading.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionLevels;
import tn.esprit.floorlight.trading.domain.ProtectionStatus;
import tn.esprit.floorlight.trading.domain.Protections;
import tn.esprit.floorlight.trading.domain.TimeInForce;
import tn.esprit.floorlight.trading.domain.WaitReason;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Provenance des exécutions (EXT-240, ADR-107 ; AUD-01 et AUD-04 de l'audit EXT-238) : un ordre ou une
 * protection posés sur un prix réel ne s'exécutent jamais à un prix de rejeu ou de simulation ; chaque
 * exécution dit la source et le mode de son prix ; un portefeuille qui mêle deux modes le dit.
 *
 * <p>Sur l'instrument PRV, réservé à ces tests : leurs prix de rejeu ne touchent aucun autre test.
 */
@IntegrationTest
class ExecutionProvenanceIntegrationTest {

    private static final String SYMBOL = "PRV";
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
    private OrderService orderService;

    @Autowired
    private OrderExecution execution;

    @Autowired
    private ProtectionService protectionService;

    @Autowired
    private ProtectionTrigger protectionTrigger;

    @Autowired
    private Orders orders;

    @Autowired
    private Protections protections;

    @Autowired
    private JdbcTemplate jdbc;

    private ApiClient api;
    private String token;
    private OrderOwner owner;
    private UUID portfolioId;

    @BeforeEach
    void openAPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        token = api.login(api.registerVerifiedClient("provenance", "Provenance"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        owner = new OrderOwner(
                UUID.fromString(api.body(api.get("/api/v1/me", token)).get("id").asString()), Set.of());
        portfolioId = UUID.fromString(api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Provenance", "referenceCurrency", "USD", "initialCapital", "10000"),
                        token))
                .get("id")
                .asString());
        model.reset();
        MarketQuotes.publish(quotes, SYMBOL, "100");
    }

    @AfterEach
    void backToTheRealMode() {
        model.reset();
        MarketQuotes.publish(quotes, SYMBOL, "100");
    }

    private Order placeLimitBuy() {
        model.thenWait(SYMBOL, WaitReason.LIMIT_NOT_REACHED);
        OrderTicket ticket = new OrderTicket(
                SYMBOL,
                OrderSide.BUY,
                OrderType.LIMIT,
                new BigDecimal("10"),
                new BigDecimal("95"),
                null,
                TimeInForce.GTC);
        return orderService.place(owner, portfolioId, ticket, UUID.randomUUID(), Optional.empty());
    }

    private long executionsOf(UUID orderId) {
        Long count =
                jdbc.queryForObject("SELECT count(*) FROM core.executions WHERE order_id = ?", Long.class, orderId);
        return count == null ? 0 : count;
    }

    private void buyAtMarket(String quantity) {
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId",
                                portfolioId.toString(),
                                "symbol",
                                SYMBOL,
                                "side",
                                "BUY",
                                "orderType",
                                "MARKET",
                                "quantity",
                                quantity,
                                "timeInForce",
                                "DAY"),
                        token,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    @Test
    void aReplayPriceNeverExecutesAnOrderPlacedOnARealPrice() {
        // AUD-01 : posé en Réel différé, l'ordre attend sa limite ; le moteur passe en Rejeu historique
        // et le prix rejoué (60) est sous la limite : avant l'ADR-107, l'ordre s'exécutait à 60
        Order order = placeLimitBuy();
        assertThat(order.priceMode()).contains(PriceMode.REAL_DELAYED);

        MarketQuotes.publish(quotes, SYMBOL, "60", QuoteSource.HISTORICAL_REPLAY);
        model.thenFill(SYMBOL, "60", "0");
        execution.retry(order.id());

        Order suspended = orders.findById(order.id()).orElseThrow();
        assertThat(suspended.status()).isEqualTo(OrderStatus.PENDING);
        assertThat(suspended.statusReason()).contains("MARKET_MODE_CHANGED");
        assertThat(suspended.statusDetail())
                .hasValueSatisfying(
                        detail -> assertThat(detail).contains("Réel différé").contains("Rejeu historique"));
        assertThat(executionsOf(order.id())).isZero();

        // Le retour du Réel différé : l'ordre reprend, et s'exécute à un prix réel
        MarketQuotes.publish(quotes, SYMBOL, "94.50");
        model.reset();
        model.thenFill(SYMBOL, "94.50", "0");
        execution.retry(order.id());

        assertThat(orders.findById(order.id()).orElseThrow().status()).isEqualTo(OrderStatus.FILLED);
        assertThat(jdbc.queryForObject(
                        "SELECT price_source FROM core.executions WHERE order_id = ?", String.class, order.id()))
                .isEqualTo("REAL_DELAYED");
    }

    @Test
    void aSimulatedPriceNeverExecutesAnOrderPlacedOnARealPrice() {
        Order order = placeLimitBuy();

        MarketQuotes.publish(quotes, SYMBOL, "50", QuoteSource.SIMULATED);
        model.thenFill(SYMBOL, "50", "0");
        execution.retry(order.id());

        assertThat(orders.findById(order.id()).orElseThrow().statusReason()).contains("MARKET_MODE_CHANGED");
        assertThat(executionsOf(order.id())).isZero();
    }

    @Test
    void theOwnerIsToldOnceThatTheOrderIsSuspended() throws InterruptedException {
        Order order = placeLimitBuy();

        MarketQuotes.publish(quotes, SYMBOL, "60", QuoteSource.HISTORICAL_REPLAY);
        execution.retry(order.id());
        execution.retry(order.id());

        Instant deadline = Instant.now().plus(PATIENCE);
        List<JsonNode> suspensions = suspensionNotices();
        while (suspensions.isEmpty() && Instant.now().isBefore(deadline)) {
            Thread.sleep(50);
            suspensions = suspensionNotices();
        }
        assertThat(suspensions).hasSize(1);
        assertThat(suspensions.getFirst().get("body").asString()).contains("Rejeu historique");
    }

    private List<JsonNode> suspensionNotices() {
        JsonNode page = api.body(api.get("/api/v1/me/notifications", token));
        JsonNode items = page.get("items");
        return items.valueStream()
                .filter(notice -> "ORDER_SUSPENDED".equals(notice.get("type").asString()))
                .toList();
    }

    @Test
    void aReplayPriceNeverTriggersAProtectionSetOnARealPrice() {
        buyAtMarket("10");
        Protection protection = protectionService.protect(
                owner, portfolioId, SYMBOL, new ProtectionLevels(new BigDecimal("90"), null, null));
        assertThat(protection.priceMode()).contains(PriceMode.REAL_DELAYED);

        // Le rejeu passe sous le stop-loss : la protection n'est pas jugée sur ce prix
        protectionTrigger.evaluate(
                protection.id(),
                new LatestPrice(
                        SYMBOL, new BigDecimal("50"), new BigDecimal("50"), "HISTORICAL_REPLAY", Instant.now()));

        assertThat(protections.findById(protection.id()).orElseThrow().status()).isEqualTo(ProtectionStatus.ACTIVE);
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.orders WHERE portfolio_id = ? AND side = 'SELL'",
                        Long.class,
                        portfolioId))
                .isZero();
    }

    @Test
    void aProtectionSaleDecidedOnARealPriceDoesNotLeaveAtAReplayPrice() {
        // Relecture n° 1 (D1) : le prix change de mode entre la décision et l'envoi de la vente
        buyAtMarket("10");
        Protection protection = protectionService.protect(
                owner, portfolioId, SYMBOL, new ProtectionLevels(new BigDecimal("90"), null, null));
        MarketQuotes.publish(quotes, SYMBOL, "50", QuoteSource.HISTORICAL_REPLAY);

        assertThatThrownBy(() -> orderService.sellForProtection(
                        protection, new BigDecimal("10"), OrderSource.STOP_LOSS, new BigDecimal("89")))
                .isInstanceOf(BusinessException.class)
                .extracting(refused -> ((BusinessException) refused).code())
                .isEqualTo("MARKET_MODE_CHANGED");
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.orders WHERE portfolio_id = ? AND side = 'SELL'",
                        Long.class,
                        portfolioId))
                .isZero();
        assertThat(protections.findById(protection.id()).orElseThrow().status()).isEqualTo(ProtectionStatus.ACTIVE);
    }

    @Test
    void aProtectionSetOnARealPriceIsNotChangedDuringAReplay() {
        // Relecture n° 1 (D2) : la changer pendant un rejeu la rattacherait en silence aux prix rejoués
        buyAtMarket("10");
        Protection protection = protectionService.protect(
                owner, portfolioId, SYMBOL, new ProtectionLevels(new BigDecimal("90"), null, null));
        MarketQuotes.publish(quotes, SYMBOL, "60", QuoteSource.HISTORICAL_REPLAY);

        assertThatThrownBy(() -> protectionService.protect(
                        owner, portfolioId, SYMBOL, new ProtectionLevels(new BigDecimal("55"), null, null)))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Protection posée en Réel différé");
        Protection kept = protections.findById(protection.id()).orElseThrow();
        assertThat(kept.priceMode()).contains(PriceMode.REAL_DELAYED);
        assertThat(kept.levels().stopLossPrice()).isEqualByComparingTo("90");
    }

    @Test
    void eachExecutionShowsTheSourceAndTheModeOfItsPrice() {
        // AUD-04 : une exécution en Réel différé, puis une en Simulé
        buyAtMarket("2");
        MarketQuotes.publish(quotes, SYMBOL, "101", QuoteSource.SIMULATED);
        buyAtMarket("3");

        JsonNode items = api.body(api.get("/api/v1/executions?portfolioId=" + portfolioId + "&isAscending=true", token))
                .get("items");
        assertThat(items.size()).isEqualTo(2);
        JsonNode real = items.get(0);
        assertThat(real.get("priceSource").asString()).isEqualTo("REAL_DELAYED");
        assertThat(real.get("priceMode").asString()).isEqualTo("REAL_DELAYED");
        assertThat(real.get("referencePrice").asString()).isEqualTo("100");
        assertThat(real.get("priceQuotedAt").isNull()).isFalse();
        assertThat(real.get("spreadCost").asString()).isEqualTo("0");
        assertThat(real.get("impactCost").asString()).isEqualTo("0");
        JsonNode simulated = items.get(1);
        assertThat(simulated.get("priceSource").asString()).isEqualTo("SIMULATED");
        assertThat(simulated.get("priceMode").asString()).isEqualTo("SIMULATED");
        assertThat(simulated.get("referencePrice").asString()).isEqualTo("101");
    }

    @Test
    void aPortfolioThatMixesTwoModesSaysSo() {
        buyAtMarket("2");
        JsonNode single =
                api.body(api.get("/api/v1/portfolios/" + portfolioId, token)).get("executionProvenance");
        assertThat(single.get("modes").valueStream().map(JsonNode::asString).toList())
                .containsExactly("REAL_DELAYED");
        assertThat(single.get("isMixed").asBoolean()).isFalse();

        MarketQuotes.publish(quotes, SYMBOL, "99", QuoteSource.HISTORICAL_REPLAY);
        buyAtMarket("1");

        JsonNode mixed =
                api.body(api.get("/api/v1/portfolios/" + portfolioId, token)).get("executionProvenance");
        assertThat(mixed.get("modes").valueStream().map(JsonNode::asString).toList())
                .containsExactly("REAL_DELAYED", "HISTORICAL_REPLAY");
        assertThat(mixed.get("isMixed").asBoolean()).isTrue();
        assertThat(mixed.get("unrecordedCount").asLong()).isZero();
        JsonNode listed = api.body(api.get("/api/v1/portfolios", token)).get(0).get("executionProvenance");
        assertThat(listed.get("isMixed").asBoolean()).isTrue();
    }

    @Test
    void anOrderPlacedDuringAReplayKeepsTheReplayModeAndWaitsForItsReturn() {
        // Symétrique : un ordre posé pendant le rejeu ne s'exécute pas non plus au retour du réel
        MarketQuotes.publish(quotes, SYMBOL, "100", QuoteSource.HISTORICAL_REPLAY);
        Order order = placeLimitBuy();
        assertThat(order.priceMode()).contains(PriceMode.HISTORICAL_REPLAY);

        MarketQuotes.publish(quotes, SYMBOL, "60");
        model.thenFill(SYMBOL, "60", "0");
        execution.retry(order.id());

        assertThat(orders.findById(order.id()).orElseThrow().statusReason()).contains("MARKET_MODE_CHANGED");
        assertThat(executionsOf(order.id())).isZero();
    }
}
