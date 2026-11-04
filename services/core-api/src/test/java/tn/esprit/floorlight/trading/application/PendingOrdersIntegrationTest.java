package tn.esprit.floorlight.trading.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.market.PriceChanged;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.RecordingOrderUpdates;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.TestClock;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.TimeInForce;
import tn.esprit.floorlight.trading.domain.WaitReason;
import tools.jackson.databind.json.JsonMapper;

/**
 * Ordres en attente (TRD-03, ADR-012 D4) : réévalués à chaque prix reçu, expirés à la clôture. Sur
 * Airbus, qu'aucun autre test n'utilise : leurs ordres en attente ne s'en mêlent pas.
 */
@IntegrationTest
class PendingOrdersIntegrationTest {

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
    private PendingOrders pendingOrders;

    @Autowired
    private Orders orders;

    @Autowired
    private ApplicationEventPublisher events;

    @Autowired
    private TestClock clock;

    @Autowired
    private PortfolioLedger ledger;

    @Autowired
    private TransactionTemplate transaction;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private RecordingOrderUpdates orderUpdates;

    @Autowired
    private OrderExecution execution;

    private OrderOwner owner;
    private UUID portfolioId;

    @BeforeEach
    void openAPortfolio() {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        String token = api.login(api.registerVerifiedClient("attente", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        owner = new OrderOwner(
                UUID.fromString(api.body(api.get("/api/v1/me", token)).get("id").asString()), Set.of());
        portfolioId = UUID.fromString(api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Attente", "referenceCurrency", "USD", "initialCapital", "10000"),
                        token))
                .get("id")
                .asString());
        model.reset();
        MarketQuotes.publish(quotes, "AIR", "100");
        MarketQuotes.publish(quotes, "EURUSD", "1.10");
    }

    @AfterEach
    void restore() {
        model.reset();
        clock.reset();
    }

    private Order placeLimitBuy(TimeInForce validity) {
        model.thenWait("AIR", WaitReason.LIMIT_NOT_REACHED);
        OrderTicket ticket = new OrderTicket(
                "AIR", OrderSide.BUY, OrderType.LIMIT, new BigDecimal("10"), new BigDecimal("95"), null, validity);
        return orderService.place(owner, portfolioId, ticket, UUID.randomUUID(), Optional.empty());
    }

    private OrderStatus statusAfterWaiting(UUID orderId, OrderStatus expected) throws InterruptedException {
        Instant deadline = Instant.now().plus(PATIENCE);
        OrderStatus status = orders.findById(orderId).orElseThrow().status();
        while (status != expected && Instant.now().isBefore(deadline)) {
            Thread.sleep(50);
            status = orders.findById(orderId).orElseThrow().status();
        }
        return status;
    }

    private boolean isAnnouncedAfterWaiting(UUID orderId, OrderStatus status) throws InterruptedException {
        Instant deadline = Instant.now().plus(PATIENCE);
        while (!orderUpdates.hasAnnounced(orderId, status) && Instant.now().isBefore(deadline)) {
            Thread.sleep(50);
        }
        return orderUpdates.hasAnnounced(orderId, status);
    }

    @Test
    void aLimitOrderIsExecutedWhenANewPriceReachesItsLimit() throws InterruptedException {
        Order order = placeLimitBuy(TimeInForce.GTC);
        assertThat(order.statusReason()).contains("LIMIT_NOT_REACHED");

        MarketQuotes.publish(quotes, "AIR", "94.50");
        model.thenFill("AIR", "94.50", "0");
        events.publishEvent(new PriceChanged("AIR", new BigDecimal("94.50"), Instant.now()));

        assertThat(statusAfterWaiting(order.id(), OrderStatus.FILLED)).isEqualTo(OrderStatus.FILLED);
        assertThat(orders.findById(order.id()).orElseThrow().averageFillPrice())
                .hasValueSatisfying(price -> assertThat(price).isEqualByComparingTo("94.50"));
        // TRD-03 : l'exécution automatique est annoncée en direct au propriétaire
        assertThat(isAnnouncedAfterWaiting(order.id(), OrderStatus.FILLED)).isTrue();
    }

    @Test
    void aNewPriceThatChangesNothingLeavesTheOrderUntouched() {
        // Limite 95 jamais atteinte : un nouveau prix ne change rien, l'ordre garde sa version et
        // personne n'est prévenu ; la modification préparée avant ce prix passe donc sans conflit
        Order order = placeLimitBuy(TimeInForce.GTC);
        long announced = orderUpdates.announcementsOf(order.id());
        model.thenWait("AIR", WaitReason.LIMIT_NOT_REACHED);
        MarketQuotes.publish(quotes, "AIR", "99");

        execution.retry(order.id());

        Order unchanged = orders.findById(order.id()).orElseThrow();
        assertThat(unchanged.version()).isEqualTo(order.version());
        assertThat(orderUpdates.announcementsOf(order.id())).isEqualTo(announced);
        Order modified = orderService.modify(
                owner, order.id(), new OrderChange(new BigDecimal("12"), new BigDecimal("95"), null, order.version()));
        assertThat(modified.quantity()).isEqualByComparingTo("12");
    }

    @Test
    void aPriceStillAboveTheLimitDoesNotQueryTheExecutionModel() {
        Order order = placeLimitBuy(TimeInForce.GTC);
        int asked = model.queries().size();
        MarketQuotes.publish(quotes, "AIR", "99");

        execution.retry(order.id());

        assertThat(model.queries()).hasSize(asked);
        assertThat(orders.findById(order.id()).orElseThrow().status()).isEqualTo(OrderStatus.PENDING);
    }

    @Test
    void aDayOrderExpiresAfterTheCloseOfItsSession() {
        Order order = placeLimitBuy(TimeInForce.DAY);
        assertThat(order.expiresAt()).isPresent();

        // Le modèle des tests place la clôture 2 h plus tard : 3 h après, la séance est finie
        clock.advance(Duration.ofHours(3));
        pendingOrders.expireEndedDayOrders();

        Order expired = orders.findById(order.id()).orElseThrow();
        assertThat(expired.status()).isEqualTo(OrderStatus.EXPIRED);
        assertThat(expired.statusReason()).contains("DAY_ENDED");
    }

    /**
     * Défaut du 04/11/2026 : l'expiration lisait l'ordre, attendait le verrou du portefeuille, puis
     * écrivait sans relire. Un ordre annulé ou expiré pendant cette attente faisait échouer le tour
     * (conflit de version), et tout le rejeu des clients de démonstration avec lui.
     */
    @Test
    void anOrderChangedWhileItsExpiryWaitsForTheLockIsLeftAlone() {
        Order order = placeLimitBuy(TimeInForce.DAY);
        clock.advance(Duration.ofHours(3));

        CompletableFuture<Void> expiry = transaction.execute(status -> {
            ledger.lockForTrading(order.portfolioId(), order.ownerId()).orElseThrow();
            CompletableFuture<Void> running = CompletableFuture.runAsync(pendingOrders::expireEndedDayOrders);
            waitForABlockedQuery();
            Order held = orders.findById(order.id()).orElseThrow();
            held.cancel("USER_REQUEST", "Annulé pendant l'attente du verrou", clock.instant());
            orders.save(held);
            return running;
        });

        assertThatCode(() -> expiry.get(PATIENCE.toSeconds(), TimeUnit.SECONDS)).doesNotThrowAnyException();
        assertThat(orders.findById(order.id()).orElseThrow().status()).isEqualTo(OrderStatus.CANCELLED);
    }

    private void waitForABlockedQuery() {
        Instant deadline = Instant.now().plus(PATIENCE);
        while (Instant.now().isBefore(deadline)) {
            Integer blocked = jdbc.queryForObject(
                    "SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock'", Integer.class);
            if (blocked != null && blocked > 0) {
                return;
            }
            Thread.onSpinWait();
        }
        throw new AssertionError("l'expiration n'a jamais attendu le verrou du portefeuille");
    }

    @Test
    void aGoodTillCancelledOrderDoesNotExpire() {
        Order order = placeLimitBuy(TimeInForce.GTC);

        clock.advance(Duration.ofDays(3));
        pendingOrders.expireEndedDayOrders();

        assertThat(orders.findById(order.id()).orElseThrow().status()).isEqualTo(OrderStatus.PENDING);
    }
}
