package tn.esprit.floorlight.challenges.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.challenges.application.CompetitionFinalizer;
import tn.esprit.floorlight.challenges.application.CompetitionSnapshotJob;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.market.PriceChanged;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.TestClock;
import tn.esprit.floorlight.trading.domain.WaitReason;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Un concours de bout en bout sur une vraie base (FOR-06, ADR-026) : le formateur l'écrit, deux
 * élèves s'inscrivent (portefeuilles dédiés), l'un achète puis le cours baisse ; le classement
 * ajusté au risque met devant celui resté en liquidités, puis il est figé à la fin.
 */
@IntegrationTest
class CompetitionIntegrationTest {

    private static final String SYMBOL = "MSFT";
    private static final String ROUTE = "/api/v1/competitions";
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
    private TestClock clock;

    @Autowired
    private DemoAccountsService demoAccounts;

    @Autowired
    private CompetitionSnapshotJob snapshotJob;

    @Autowired
    private CompetitionFinalizer finalizer;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private ApplicationEventPublisher events;

    private ApiClient api;
    private String instructorEmail;
    private String aliceEmail;
    private String bobEmail;
    private String instructor;
    private String alice;
    private String bob;

    @BeforeEach
    void openSessions() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        clock.reset();
        model.reset();
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        instructorEmail = DemoAccountsService.DEMO_ACCOUNTS.stream()
                .filter(account -> account.role() == Role.INSTRUCTOR)
                .findFirst()
                .orElseThrow()
                .email();
        aliceEmail = api.registerVerifiedClient("concours-alice", "Alice T.");
        bobEmail = api.registerVerifiedClient("concours-bob", "Bob L.");
        signIn();
        MarketQuotes.publish(quotes, SYMBOL, "100");
    }

    /** Les jetons d'accès suivent l'horloge des tests : après l'avoir avancée, on se reconnecte. */
    private void signIn() {
        instructor = api.login(instructorEmail, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
        alice = api.login(aliceEmail, ApiClient.STRONG_PASSWORD).accessToken();
        bob = api.login(bobEmail, ApiClient.STRONG_PASSWORD).accessToken();
    }

    @AfterEach
    void restore() {
        clock.reset();
        model.reset();
    }

    private Map<String, Object> competition(Instant startsAt, Instant endsAt) {
        Map<String, Object> body = new HashMap<>();
        body.put("title", "Concours " + UUID.randomUUID().toString().substring(0, 8));
        body.put("description", "Une journée pour faire fructifier 10 000 USD.");
        body.put("rules", "Toutes les classes d'actifs ; classement ajusté au risque.");
        body.put("startsAt", startsAt.toString());
        body.put("endsAt", endsAt.toString());
        body.put("initialCapital", "10000");
        body.put("referenceCurrency", "USD");
        return body;
    }

    private MvcTestResult buy(String token, String portfolioId) {
        return order(token, portfolioId, null);
    }

    /** Achat de 50 MSFT : au marché, ou à cours limité si {@code limitPrice} est donné. */
    private MvcTestResult order(String token, String portfolioId, String limitPrice) {
        Map<String, Object> ticket = new HashMap<>();
        ticket.put("portfolioId", portfolioId);
        ticket.put("symbol", SYMBOL);
        ticket.put("side", "BUY");
        ticket.put("orderType", limitPrice == null ? "MARKET" : "LIMIT");
        ticket.put("quantity", "50");
        ticket.put("timeInForce", "GTC");
        if (limitPrice != null) {
            ticket.put("limitPrice", limitPrice);
        }
        return api.post(
                "/api/v1/orders",
                ticket,
                token,
                "Idempotency-Key",
                UUID.randomUUID().toString());
    }

    private String statusAfterWaiting(String orderId, String token, String expected) throws InterruptedException {
        Instant deadline = Instant.now().plus(PATIENCE);
        String status = api.body(api.get("/api/v1/orders/" + orderId, token))
                .get("status")
                .asString();
        while (!status.equals(expected) && Instant.now().isBefore(deadline)) {
            Thread.sleep(50);
            status = api.body(api.get("/api/v1/orders/" + orderId, token))
                    .get("status")
                    .asString();
        }
        return status;
    }

    @Test
    void aCompetitionIsJoinedTradedRankedAndFrozen() throws InterruptedException {
        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        Instant endsAt = startsAt.plus(Duration.ofDays(1));
        MvcTestResult created = api.post(ROUTE, competition(startsAt, endsAt), instructor);
        assertThat(created).hasStatus(201);
        String competitionId = api.body(created).get("id").asString();
        assertThat(api.body(created).get("status").asString()).isEqualTo("UPCOMING");
        assertThat(api.body(created).get("isEditable").asBoolean()).isTrue();
        // Brouillon (EXT-156) : les élèves ne le voient pas, ne s'y inscrivent pas ; publié, si
        assertThat(api.body(created).get("isPublished").asBoolean()).isFalse();
        assertThat(api.get(ROUTE + "/" + competitionId, alice)).hasStatus(404);
        assertThat(api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), alice))
                .hasStatus(404);
        assertThat(api.post(ROUTE + "/" + competitionId + "/publication", Map.of(), alice))
                .hasStatus(403);
        assertThat(api.body(api.post(ROUTE + "/" + competitionId + "/publication", Map.of(), instructor))
                        .get("isPublished")
                        .asBoolean())
                .isTrue();

        // S'inscrire ouvre un portefeuille dédié, une seule fois
        MvcTestResult aliceJoins = api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), alice);
        assertThat(aliceJoins).hasStatus(201);
        JsonNode joined = api.body(aliceJoins);
        String alicePortfolio = joined.get("myEntry").get("portfolioId").asString();
        assertThat(joined.get("participantCount").asInt()).isEqualTo(1);
        assertThat(api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), alice))
                .hasStatus(409);
        String bobPortfolio = api.body(api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), bob))
                .get("myEntry")
                .get("portfolioId")
                .asString();
        JsonNode portfolio = api.body(api.get("/api/v1/portfolios/" + alicePortfolio, alice));
        assertThat(portfolio.get("kind").asString()).isEqualTo("COMPETITION");
        assertThat(portfolio.get("initialCapital").asString()).isEqualTo("10000.00");
        // Les dates d'un concours sont gardées à la seconde (CompetitionDraft)
        assertThat(Instant.parse(portfolio.get("tradingOpensAt").asString()))
                .isEqualTo(startsAt.truncatedTo(ChronoUnit.SECONDS));

        // Avant le début : ni ordre ni réinitialisation
        MvcTestResult early = buy(alice, alicePortfolio);
        assertThat(early).hasStatus(422);
        assertThat(api.body(early).get("code").asString()).isEqualTo("TRADING_WINDOW_CLOSED");
        MvcTestResult reset = api.post("/api/v1/portfolios/" + alicePortfolio + "/reset", Map.of(), alice);
        assertThat(reset).hasStatus(422);
        assertThat(api.body(reset).get("code").asString()).isEqualTo("COMPETITION_PORTFOLIO_RESET");

        // Pendant le concours : Alice achète 50 MSFT à 100, puis le cours tombe à 80
        clock.advance(Duration.ofHours(2));
        signIn();
        assertThat(buy(alice, alicePortfolio)).hasStatus(201);
        // Bob attend un cours de 60, qui n'arrivera qu'après la fin
        model.thenWait(SYMBOL, WaitReason.LIMIT_NOT_REACHED);
        String pendingOrder = api.body(order(bob, bobPortfolio, "60")).get("id").asString();
        snapshotJob.snapshotRunningCompetitions();
        MarketQuotes.publish(quotes, SYMBOL, "80");
        assertThat(api.put(ROUTE + "/" + competitionId, competition(startsAt, endsAt), instructor))
                .hasStatus(422);

        JsonNode live = api.body(api.get(ROUTE + "/" + competitionId + "/leaderboard", bob));
        assertThat(live.get("isFinal").asBoolean()).isFalse();
        JsonNode first = live.get("standings").get(0);
        JsonNode second = live.get("standings").get(1);
        // Bob, resté en liquidités, devant Alice : 50 × (80 − 100) = −1 000 (et les frais), soit
        // environ −10 % de rendement et autant de drawdown
        assertThat(first.get("displayName").asString()).isEqualTo("Bob L.");
        assertThat(first.get("isMe").asBoolean()).isTrue();
        assertThat(first.get("score").asDouble()).isZero();
        assertThat(second.get("displayName").asString()).isEqualTo("Alice T.");
        assertThat(second.get("totalReturn").asDouble()).isCloseTo(-0.10, within(0.01));
        assertThat(second.get("score").asDouble())
                .isCloseTo(
                        second.get("totalReturn").asDouble()
                                - 0.5 * second.get("maxDrawdown").asDouble(),
                        within(1e-9));
        // Par participant (EXT-155) : ses ordres exécutés ; pas de Sharpe avant cinq jours
        assertThat(second.get("orderCount").asLong()).isEqualTo(1);
        assertThat(first.get("orderCount").asLong()).isZero();
        assertThat(second.get("sharpeRatio").isNull()).isTrue();

        // Après la fin : classement figé, ordres refusés
        clock.advance(Duration.ofDays(1));
        signIn();
        finalizer.finalizeEndedCompetitions();
        JsonNode frozen = api.body(api.get(ROUTE + "/" + competitionId + "/leaderboard", alice));
        assertThat(frozen.get("isFinal").asBoolean()).isTrue();
        assertThat(frozen.get("standings").get(1).get("isMe").asBoolean()).isTrue();
        assertThat(api.body(api.get(ROUTE + "/" + competitionId, alice))
                        .get("myEntry")
                        .get("finalRank")
                        .asInt())
                .isEqualTo(2);
        assertThat(buy(bob, bobPortfolio)).hasStatus(422);
        // L'ordre en attente, déclenché après la fin, est refusé par le grand livre (ADR-026 D1)
        String cashBefore = api.body(api.get("/api/v1/portfolios/" + bobPortfolio, bob))
                .get("cash")
                .asString();
        MarketQuotes.publish(quotes, SYMBOL, "59");
        model.thenFill(SYMBOL, "59", "0");
        events.publishEvent(new PriceChanged(SYMBOL, new BigDecimal("59"), Instant.now()));
        assertThat(statusAfterWaiting(pendingOrder, bob, "REJECTED")).isEqualTo("REJECTED");
        assertThat(api.body(api.get("/api/v1/orders/" + pendingOrder, bob))
                        .get("statusReason")
                        .asString())
                .isEqualTo("TRADING_WINDOW_CLOSED");
        assertThat(api.body(api.get("/api/v1/portfolios/" + bobPortfolio, bob))
                        .get("cash")
                        .asString())
                .isEqualTo(cashBefore);
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.audit_logs WHERE action = 'COMPETITION_JOINED' AND target_id = ?",
                        Integer.class,
                        competitionId))
                .isEqualTo(2);
    }

    private static Map<String, Object> privateCompetition(int days) {
        return Map.of("title", "Entre amis", "days", days, "initialCapital", "10000", "referenceCurrency", "TND");
    }

    @Test
    void aPrivateCompetitionIsSeenAndJoinedOnlyWithItsCode() {
        assertThat(api.post(ROUTE + "/private", privateCompetition(5), alice)).hasStatus(400);
        MvcTestResult opened = api.post(ROUTE + "/private", privateCompetition(7), alice);
        assertThat(opened).hasStatus(201);
        JsonNode competition = api.body(opened);
        String page = ROUTE + "/" + competition.get("id").asString();
        String code = competition.get("joinCode").asString();
        assertThat(competition.get("isPrivate").asBoolean()).isTrue();
        assertThat(competition.get("status").asString()).isEqualTo("RUNNING");
        assertThat(competition.get("myEntry").isNull()).isFalse();
        assertThat(code).hasSize(8);

        // Sans le code : introuvable, par sa page comme par la liste
        assertThat(api.get(page, bob)).hasStatus(404);
        assertThat(api.get(page + "/leaderboard", bob)).hasStatus(404);
        assertThat(api.post(page + "/entries", Map.of(), bob)).hasStatus(404);
        assertThat(api.body(api.get(ROUTE, bob)).toString()).doesNotContain(code, "Entre amis");
        assertThat(api.post(ROUTE + "/private/entries", Map.of("code", "AAAAAAAA"), bob))
                .hasStatus(404);
        // Qui gère les concours le voit, sans son code
        assertThat(api.body(api.get(page, instructor)).get("joinCode").isNull()).isTrue();

        // Avec le code, tapé en minuscules et coupé par un tiret
        String typed = code.substring(0, 4).toLowerCase(java.util.Locale.ROOT) + "-" + code.substring(4);
        assertThat(api.post(ROUTE + "/private/entries", Map.of("code", typed), bob))
                .hasStatus(201);
        assertThat(api.post(ROUTE + "/private/entries", Map.of("code", code), bob))
                .hasStatus(409);
        assertThat(api.body(api.get(page + "/leaderboard", bob))
                        .get("standings")
                        .size())
                .isEqualTo(2);
    }

    @Test
    void oneAccountKeepsAtMostThreePrivateCompetitionsOpen() {
        for (int opened = 0; opened < 3; opened++) {
            assertThat(api.post(ROUTE + "/private", privateCompetition(14), alice))
                    .hasStatus(201);
        }
        MvcTestResult fourth = api.post(ROUTE + "/private", privateCompetition(14), alice);
        assertThat(fourth).hasStatus(422);
        assertThat(api.body(fourth).get("code").asString()).isEqualTo("TOO_MANY_PRIVATE_COMPETITIONS");
    }

    private String publishedCompetition(Instant startsAt, Instant endsAt) {
        String competitionId = api.body(api.post(ROUTE, competition(startsAt, endsAt), instructor))
                .get("id")
                .asString();
        api.post(ROUTE + "/" + competitionId + "/publication", Map.of(), instructor);
        return competitionId;
    }

    @Test
    void theInstructorAnnouncesToAPublishedCompetitionOnly() {
        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        String draftId = api.body(api.post(ROUTE, competition(startsAt, startsAt.plus(Duration.ofDays(1))), instructor))
                .get("id")
                .asString();
        assertThat(api.post(ROUTE + "/" + draftId + "/announcements", Map.of("message", "Bienvenue"), instructor))
                .hasStatus(422);

        String competitionId = publishedCompetition(startsAt, startsAt.plus(Duration.ofDays(1)));
        assertThat(api.post(ROUTE + "/" + competitionId + "/announcements", Map.of("message", "Bonjour"), alice))
                .hasStatus(403);
        assertThat(api.post(
                        ROUTE + "/" + competitionId + "/announcements",
                        Map.of("message", "Le concours commence à 9 h : relisez les règles."),
                        instructor))
                .hasStatusOk();

        JsonNode seen = api.body(api.get(ROUTE + "/" + competitionId, alice));
        assertThat(seen.get("announcements").get(0).get("message").asString())
                .isEqualTo("Le concours commence à 9 h : relisez les règles.");
    }

    @Test
    void entriesCloseInTheLastFifthAndACompetitionPortfolioPassesAtMostFiftyOrdersADay() {
        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        String competitionId = publishedCompetition(startsAt, startsAt.plus(Duration.ofDays(5)));
        String portfolio = api.body(api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), alice))
                .get("myEntry")
                .get("portfolioId")
                .asString();

        // Pendant le concours : 50 petits achats passent, le 51e est refusé (EXT-156)
        clock.advance(Duration.ofHours(2));
        signIn();
        for (int order = 0; order < 50; order++) {
            assertThat(smallBuy(alice, portfolio)).as("ordre %d", order + 1).hasStatus(201);
        }
        MvcTestResult tooMany = smallBuy(alice, portfolio);
        assertThat(tooMany).hasStatus(422);
        assertThat(api.body(tooMany).get("code").asString()).isEqualTo("COMPETITION_ORDER_LIMIT");

        // Dans le dernier cinquième (après 4 jours sur 5), on ne s'inscrit plus
        clock.advance(Duration.ofDays(4));
        signIn();
        MvcTestResult late = api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), bob);
        assertThat(late).hasStatus(422);
        assertThat(api.body(late).get("code").asString()).isEqualTo("COMPETITION_CLOSED");
    }

    private MvcTestResult smallBuy(String token, String portfolioId) {
        return api.post(
                "/api/v1/orders",
                Map.of(
                        "portfolioId", portfolioId,
                        "symbol", SYMBOL,
                        "side", "BUY",
                        "orderType", "MARKET",
                        "quantity", "1",
                        "timeInForce", "GTC"),
                token,
                "Idempotency-Key",
                UUID.randomUUID().toString());
    }

    @Test
    void anArchivedCompetitionDisappearsForStudents() {
        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        String competitionId = publishedCompetition(startsAt, startsAt.plus(Duration.ofDays(2)));

        assertThat(api.post(ROUTE + "/" + competitionId + "/archive", Map.of(), instructor))
                .hasStatusOk();

        assertThat(api.get(ROUTE + "/" + competitionId, alice)).hasStatus(404);
        JsonNode listed = api.body(api.get(ROUTE, alice));
        for (JsonNode competition : listed) {
            assertThat(competition.get("id").asString()).isNotEqualTo(competitionId);
        }
        assertThat(api.get(ROUTE + "/" + competitionId, instructor)).hasStatusOk();
    }

    @Test
    void onlyInstructorsWriteCompetitionsAndBoundsAreExplained() {
        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        assertThat(api.post(ROUTE, competition(startsAt, startsAt.plus(Duration.ofDays(1))), alice))
                .hasStatus(403);
        // Le formateur gère les concours mais ne passe pas d'ordres : il ne concourt pas
        String competitionId = api.body(
                        api.post(ROUTE, competition(startsAt, startsAt.plus(Duration.ofDays(1))), instructor))
                .get("id")
                .asString();
        assertThat(api.post(ROUTE + "/" + competitionId + "/entries", Map.of(), instructor))
                .hasStatus(403);
        MvcTestResult tooShort =
                api.post(ROUTE, competition(startsAt, startsAt.plus(Duration.ofMinutes(10))), instructor);
        assertThat(tooShort).hasStatus(400);
        assertThat(api.body(tooShort).get("code").asString()).isEqualTo("COMPETITION_DURATION_INVALID");
    }
}
