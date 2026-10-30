package tn.esprit.floorlight.demo.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.demo.application.DemoReplay;
import tn.esprit.floorlight.demo.application.DemoRetirement;
import tn.esprit.floorlight.demo.domain.DemoClientPlan.PlannedPortfolio;
import tn.esprit.floorlight.demo.domain.DemoOrder;
import tn.esprit.floorlight.demo.domain.DemoPlatform;
import tn.esprit.floorlight.demo.domain.PendingDemoOrder;
import tn.esprit.floorlight.demo.domain.PortfolioView;
import tn.esprit.floorlight.demo.domain.RealHistory;
import tn.esprit.floorlight.demo.domain.ReplayedSession;
import tn.esprit.floorlight.demo.domain.SessionTick;
import tn.esprit.floorlight.demo.domain.SessionTicks;
import tn.esprit.floorlight.identity.DemoClients;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.ReplayedQuotes;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteReceived;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.TestClock;
import tn.esprit.floorlight.trading.DayOrderExpiry;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Rejeu des clients de démonstration sur un vrai PostgreSQL (ADR-017) : les clients passent par
 * l'API de core-api, les cotations rejouées par la même porte que celles de market-engine, et la
 * réinitialisation retire tout ce qui leur appartient.
 */
@IntegrationTest
class DemoReplayIntegrationTest {

    /**
     * 25 séances de New York à partir du lundi 03/08/2026 (13:30 → 20:00 UTC) : les clients arrivent
     * pendant les 20 premières, et ont encore quelques jours pour agir.
     */
    private static final LocalDate FIRST_DAY = LocalDate.of(2026, 8, 3);

    private static final int SESSIONS = 25;
    private static final int CLIENTS = 5;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoClients clients;

    @Autowired
    private InstrumentCatalogue catalogue;

    @Autowired
    private DayOrderExpiry dayOrderExpiry;

    @Autowired
    private ApplicationEventPublisher events;

    @Autowired
    private TestClock clock;

    @Autowired
    private JdbcClient jdbc;

    @AfterEach
    void backToTheRealTime() {
        clock.reset();
        retirement().retireAll();
    }

    private DemoRetirement retirement() {
        return new DemoRetirement(clients, platform(), events);
    }

    private MockMvcPlatform platform() {
        return new MockMvcPlatform(new ApiClient(mockMvc, jsonMapper, mailer), clients);
    }

    @Test
    void clientsAreReplayedThroughTheApiAtTheirPastInstantsThenRemoved() {
        AtomicInteger sweeps = new AtomicInteger();
        DemoReplay replay = new DemoReplay(
                new DemoReplay.Settings(CLIENTS, 2, 2026, sessionDays().getLast()),
                (first, last) -> List.of(
                        new RealHistory.InstrumentHistory("DMO", "EQUITY", "USD", sessions("DMO", "90", "1")),
                        // L'euro à 1,10 USD : les portefeuilles en euros achètent en dollars
                        new RealHistory.InstrumentHistory("EURUSD", "FOREX", "USD", sessions("EURUSD", "1.10", "0"))),
                catalogue,
                instant -> clock.advance(Duration.between(clock.instant(), instant)),
                replayedQuotes(),
                clients,
                platform(),
                dayOrderExpiry,
                // La veille du risque parcourt tous les portefeuilles de la base partagée des tests :
                // le test vérifie seulement qu'elle est demandée chaque soir
                sweeps::incrementAndGet,
                events);

        DemoReplay.Report report = replay.run();

        assertThat(report.clients()).isEqualTo(CLIENTS);
        assertThat(report.days()).isEqualTo(SESSIONS);
        assertThat(sweeps).hasValue(SESSIONS);
        assertThat(report.ordersAccepted()).as("bilan du rejeu : %s", report).isPositive();
        // Comptes étiquetés « Démonstration », créés et ayant passé leurs ordres dans le passé rejoué
        List<UUID> demoClients = clients.active();
        assertThat(demoClients).hasSize(CLIENTS);
        assertThat(report.cohort()).isPositive();
        Instant firstOpening = sessions("DMO", "90", "1").getFirst().opensAt();
        Instant lastClosing = sessions("DMO", "90", "1").getLast().closesAt();
        List<Instant> createdAt = jdbc.sql("SELECT created_at FROM core.users WHERE is_demo")
                .query(Instant.class)
                .list();
        assertThat(createdAt)
                .allSatisfy(at -> assertThat(at).isBetween(firstOpening.minus(Duration.ofHours(1)), lastClosing));
        List<Instant> executedAt = jdbc.sql("""
                        SELECT e.executed_at FROM core.executions e JOIN core.portfolios p ON p.id = e.portfolio_id
                        JOIN core.users u ON u.id = p.owner_id WHERE u.is_demo""").query(Instant.class).list();
        assertThat(executedAt).isNotEmpty().allSatisfy(at -> assertThat(at).isBetween(firstOpening, lastClosing));
        // Chaque exécution au prix d'une cotation rejouée de son instrument, le jour même (le modèle
        // d'exécution des tests exécute au prix donné : celui du cache, donc de la cotation rejouée)
        Map<String, List<BigDecimal>> replayedPrices = new HashMap<>();
        for (ReplayedSession session : allSessions()) {
            for (SessionTick tick : SessionTicks.of(session)) {
                replayedPrices
                        .computeIfAbsent(session.symbol() + " " + session.day(), ignored -> new ArrayList<>())
                        .add(tick.price());
            }
        }
        List<Map<String, Object>> executions = jdbc.sql("""
                        SELECT e.symbol, e.executed_at, e.price FROM core.executions e
                        JOIN core.portfolios p ON p.id = e.portfolio_id
                        JOIN core.users u ON u.id = p.owner_id WHERE u.is_demo""").query().listOfRows();
        assertThat(executions).allSatisfy(execution -> {
            LocalDate day = LocalDate.ofInstant(((Timestamp) execution.get("executed_at")).toInstant(), ZoneOffset.UTC);
            assertThat(replayedPrices.get(execution.get("symbol") + " " + day))
                    .anySatisfy(price -> assertThat(price).isEqualByComparingTo((BigDecimal) execution.get("price")));
        });

        clock.reset();
        int retired = retirement().retireAll();

        // Retirés, jamais effacés : comptes désactivés, ordres en attente annulés, journaux intacts
        assertThat(retired).isEqualTo(CLIENTS);
        assertThat(clients.active()).isEmpty();
        assertThat(jdbc.sql("SELECT count(*) FROM core.users WHERE is_demo AND status = 'DISABLED'"
                                + " AND demo_cohort = :cohort")
                        .param("cohort", report.cohort())
                        .query(Long.class)
                        .single())
                .isEqualTo(CLIENTS);
        assertThat(jdbc.sql("""
                        SELECT count(*) FROM core.orders o JOIN core.users u ON u.id = o.owner_id
                        WHERE u.is_demo AND o.status IN ('PENDING', 'PARTIALLY_FILLED')""").query(Long.class).single()).isZero();
        assertThat(jdbc.sql("""
                        SELECT count(*) FROM core.executions e JOIN core.portfolios p ON p.id = e.portfolio_id
                        JOIN core.users u ON u.id = p.owner_id WHERE u.is_demo""").query(Long.class).single()).isEqualTo(executedAt.size());
        // Le rejeu suivant crée une cohorte neuve
        assertThat(clients.nextCohort()).isEqualTo(report.cohort() + 1);
    }

    private ReplayedQuotes replayedQuotes() {
        AtomicInteger sequence = new AtomicInteger();
        return (symbol, price, previousClose, open, high, low, volume, quotedAt) ->
                events.publishEvent(new QuoteReceived(new Quote(
                        symbol,
                        price,
                        previousClose,
                        open,
                        high,
                        low,
                        volume,
                        sequence.incrementAndGet(),
                        quotedAt,
                        quotedAt,
                        QuoteSource.HISTORICAL_REPLAY)));
    }

    private static List<LocalDate> sessionDays() {
        List<LocalDate> days = new ArrayList<>();
        for (LocalDate day = FIRST_DAY; days.size() < SESSIONS; day = day.plusDays(1)) {
            if (day.getDayOfWeek().getValue() <= 5) {
                days.add(day);
            }
        }
        return days;
    }

    private static List<ReplayedSession> allSessions() {
        List<ReplayedSession> sessions = new ArrayList<>(sessions("DMO", "90", "1"));
        sessions.addAll(sessions("EURUSD", "1.10", "0"));
        return sessions;
    }

    /** Une séance par jour, qui monte de {@code step} chaque jour depuis {@code start}. */
    private static List<ReplayedSession> sessions(String symbol, String start, String step) {
        List<ReplayedSession> sessions = new ArrayList<>();
        BigDecimal previous = new BigDecimal(start);
        BigDecimal open = new BigDecimal(start);
        for (LocalDate day : sessionDays()) {
            BigDecimal close = open.add(new BigDecimal(step).divide(BigDecimal.TWO));
            BigDecimal spread = open.multiply(new BigDecimal("0.01"));
            Instant opens = day.atTime(13, 30).toInstant(ZoneOffset.UTC);
            sessions.add(new ReplayedSession(
                    symbol,
                    day,
                    open,
                    close.add(spread),
                    open.subtract(spread),
                    close,
                    100_000,
                    previous,
                    opens,
                    opens.plus(Duration.ofMinutes(390))));
            previous = close;
            open = open.add(new BigDecimal(step));
        }
        return sessions;
    }

    /** La plateforme par MockMvc : mêmes contrôleurs, mêmes contrôles que par HTTP. */
    private record MockMvcPlatform(ApiClient api, DemoClients clients) implements DemoPlatform {

        @Override
        public UUID openPortfolio(UUID clientId, PlannedPortfolio portfolio) {
            MvcTestResult opened = api.post(
                    "/api/v1/portfolios",
                    Map.of(
                            "name", portfolio.name(),
                            "referenceCurrency", portfolio.currency(),
                            "initialCapital", portfolio.initialCapital().toPlainString()),
                    clients.accessToken(clientId));
            return UUID.fromString(api.body(opened).get("id").asString());
        }

        @Override
        public void replaceRiskLimits(UUID clientId, UUID portfolioId, List<RiskLimit> limits) {
            List<Map<String, String>> rules = new ArrayList<>();
            for (RiskLimit limit : limits) {
                Map<String, String> rule = new HashMap<>();
                rule.put("kind", limit.kind());
                rule.put("target", limit.target());
                rule.put("threshold", limit.threshold());
                rule.put("severity", limit.severity());
                rules.add(rule);
            }
            api.put(
                    "/api/v1/portfolios/" + portfolioId + "/risk-limits",
                    Map.of("rules", rules),
                    clients.accessToken(clientId));
        }

        @Override
        public PortfolioView portfolio(UUID clientId, UUID portfolioId) {
            String token = clients.accessToken(clientId);
            JsonNode portfolio = api.body(api.get("/api/v1/portfolios/" + portfolioId, token));
            JsonNode positions =
                    api.body(api.get("/api/v1/portfolios/" + portfolioId + "/positions?status=OPEN", token));
            List<PortfolioView.Holding> holdings = new ArrayList<>();
            positions.forEach(position -> holdings.add(new PortfolioView.Holding(
                    position.get("symbol").asString(),
                    new BigDecimal(position.get("quantity").asString()))));
            return new PortfolioView(
                    portfolioId,
                    portfolio.get("referenceCurrency").asString(),
                    new BigDecimal(portfolio.get("cash").asString()),
                    new BigDecimal(portfolio.get("totalValue").asString()),
                    holdings);
        }

        @Override
        public List<PendingDemoOrder> pendingOrders(UUID clientId, UUID portfolioId) {
            JsonNode orders =
                    api.body(api.get("/api/v1/orders?portfolioId=" + portfolioId, clients.accessToken(clientId)));
            List<PendingDemoOrder> pending = new ArrayList<>();
            orders.forEach(order -> {
                String status = order.get("status").asString();
                if (status.equals("PENDING") || status.equals("PARTIALLY_FILLED")) {
                    pending.add(new PendingDemoOrder(
                            UUID.fromString(order.get("id").asString()),
                            LocalDate.ofInstant(
                                    Instant.parse(order.get("createdAt").asString()), ZoneOffset.UTC)));
                }
            });
            return pending;
        }

        @Override
        public Placement place(UUID clientId, UUID portfolioId, DemoOrder order) {
            Map<String, Object> body = new HashMap<>();
            body.put("portfolioId", portfolioId.toString());
            body.put("symbol", order.symbol());
            body.put("side", order.side().name());
            body.put("orderType", order.type().name());
            body.put("quantity", order.quantity().toPlainString());
            body.put("timeInForce", order.validity().name());
            putPrice(body, "limitPrice", order.limitPrice());
            putPrice(body, "stopPrice", order.stopPrice());
            putPrice(body, "stopLossPrice", order.stopLossPrice());
            putPrice(body, "takeProfitPrice", order.takeProfitPrice());
            putPrice(body, "trailingPercent", order.trailingShare());
            MvcTestResult placed = api.post(
                    "/api/v1/orders",
                    body,
                    clients.accessToken(clientId),
                    "Idempotency-Key",
                    UUID.randomUUID().toString());
            int status = placed.getResponse().getStatus();
            return status < 300
                    ? Placement.accepted()
                    : Placement.refused(api.body(placed).path("code").asString());
        }

        @Override
        public boolean cancel(UUID clientId, UUID orderId) {
            return api.post("/api/v1/orders/" + orderId + "/cancel", Map.of(), clients.accessToken(clientId))
                            .getResponse()
                            .getStatus()
                    < 300;
        }

        @Override
        public List<UUID> portfolios(UUID clientId) {
            List<UUID> ids = new ArrayList<>();
            api.body(api.get("/api/v1/portfolios", clients.accessToken(clientId)))
                    .forEach(portfolio ->
                            ids.add(UUID.fromString(portfolio.get("id").asString())));
            return ids;
        }

        @Override
        public List<UUID> liveProtections(UUID clientId, UUID portfolioId) {
            List<UUID> ids = new ArrayList<>();
            api.body(api.get("/api/v1/protections?portfolioId=" + portfolioId, clients.accessToken(clientId)))
                    .forEach(protection ->
                            ids.add(UUID.fromString(protection.get("id").asString())));
            return ids;
        }

        @Override
        public boolean removeProtection(UUID clientId, UUID protectionId) {
            return api.delete("/api/v1/protections/" + protectionId, clients.accessToken(clientId))
                            .getResponse()
                            .getStatus()
                    < 300;
        }

        private static void putPrice(Map<String, Object> body, String name, BigDecimal price) {
            if (price != null) {
                body.put(name, price.toPlainString());
            }
        }
    }
}
