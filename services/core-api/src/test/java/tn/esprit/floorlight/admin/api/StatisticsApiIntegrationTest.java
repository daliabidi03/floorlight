package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.admin.domain.StatisticsReadings;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.ManualTaskExecutor;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Statistiques globales (ADM-11) sur une vraie base. La base est partagée par tous les tests : on
 * compare ce que montrent les statistiques avant et après l'action d'un nouveau client.
 */
@IntegrationTest
class StatisticsApiIntegrationTest {

    private static final String PATH = "/api/v1/admin/statistics";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private QuoteCache quotes;

    @Autowired
    private ScriptedExecutionModel model;

    @Autowired
    @Qualifier("riskReviewExecutor")
    private ManualTaskExecutor riskThread;

    @Autowired
    private TestClock clock;

    @Autowired
    private StatisticsReadings readings;

    @Autowired
    private JdbcClient jdbc;

    private ApiClient api;
    private String adminToken;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
    }

    @AfterEach
    void backToNow() {
        clock.reset();
        riskThread.discardPending();
    }

    /** Un nouveau client ouvre un portefeuille et achète une Apple, à l'heure de l'horloge. */
    private void aNewClientBuysOneApple() {
        aClientBuysOneApple(ApiClient.uniqueEmail("statistiques"));
    }

    private void aClientBuysOneApple(String email) {
        String trader = api.login(api.registerVerifiedClientAt(email, "Statistiques"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        String portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Statistiques", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId", portfolioId,
                                "symbol", "AAPL",
                                "side", "BUY",
                                "orderType", "MARKET",
                                "quantity", "1",
                                "timeInForce", "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private JsonNode statistics(int days, String population) {
        return api.body(api.get(PATH + "?days=" + days + "&population=" + population, adminToken));
    }

    private static JsonNode day(JsonNode statistics, LocalDate day) {
        return StreamSupport.stream(statistics.get("days").spliterator(), false)
                .filter(row -> row.get("day").asString().equals(day.toString()))
                .findFirst()
                .orElseThrow();
    }

    private static long moduleActions(JsonNode statistics, String module) {
        return StreamSupport.stream(statistics.get("moduleUsage").spliterator(), false)
                .filter(row -> row.get("module").asString().equals(module))
                .mapToLong(row -> row.get("actions").asLong())
                .sum();
    }

    private static LocalDate today() {
        return LocalDate.now(ZoneOffset.UTC);
    }

    /**
     * AUD-28 : un compte inscrit comme ceux des parcours automatiques (adresse en « .test ») n'est
     * jamais un client réel ; il compte dans la population des tests, et dans « tous ».
     */
    @Test
    void aJourneyAccountIsATestAccountNeverARealClient() {
        JsonNode realBefore = statistics(1, "REAL");
        JsonNode testBefore = statistics(1, "TEST");
        JsonNode allBefore = statistics(1, "ALL");

        aClientBuysOneApple(ApiClient.uniqueJourneyEmail("parcours"));

        JsonNode realAfter = statistics(1, "REAL");
        JsonNode testAfter = statistics(1, "TEST");
        JsonNode allAfter = statistics(1, "ALL");
        assertThat(day(realAfter, today()).get("ordersPlaced").asLong())
                .isEqualTo(day(realBefore, today()).get("ordersPlaced").asLong());
        assertThat(realAfter.get("activeClients").get("today").asLong())
                .isEqualTo(realBefore.get("activeClients").get("today").asLong());
        assertThat(day(testAfter, today()).get("ordersPlaced").asLong())
                .isEqualTo(day(testBefore, today()).get("ordersPlaced").asLong() + 1);
        assertThat(testAfter.get("activeClients").get("today").asLong())
                .isEqualTo(testBefore.get("activeClients").get("today").asLong() + 1);
        assertThat(allAfter.get("activeClients").get("today").asLong())
                .isEqualTo(allBefore.get("activeClients").get("today").asLong() + 1);
    }

    @Test
    void todaysActivityCountsAtOnceAndOnlyForItsPopulation() {
        JsonNode before = statistics(1, "REAL");
        JsonNode demoBefore = statistics(1, "DEMO");

        aNewClientBuysOneApple();

        JsonNode after = statistics(1, "REAL");
        JsonNode todayBefore = day(before, today());
        JsonNode todayAfter = day(after, today());
        assertThat(todayAfter.get("ordersPlaced").asLong())
                .isEqualTo(todayBefore.get("ordersPlaced").asLong() + 1);
        assertThat(todayAfter.get("ordersFilled").asLong())
                .isEqualTo(todayBefore.get("ordersFilled").asLong() + 1);
        assertThat(todayAfter.get("activeClients").asLong())
                .isEqualTo(todayBefore.get("activeClients").asLong() + 1);
        assertThat(after.get("activeClients").get("today").asLong())
                .isEqualTo(before.get("activeClients").get("today").asLong() + 1);
        // Ordre au marché : passé et exécuté pendant la requête du client, deux actions à son nom (une
        // exécution faite plus tard par la plateforme, sans rôle, ne compterait pas)
        assertThat(moduleActions(after, "TRADING")).isEqualTo(moduleActions(before, "TRADING") + 2);
        assertThat(after.get("topInstruments").toString()).contains("AAPL");
        assertThat(after.get("performance")).hasSize(8);

        // Un vrai client ne compte pas parmi les clients de démonstration
        assertThat(day(statistics(1, "DEMO"), today()).get("ordersPlaced").asLong())
                .isEqualTo(day(demoBefore, today()).get("ordersPlaced").asLong());
    }

    @Test
    void aDayThatEndedEntersTheClosedViewsAtTheNextRefreshWithoutCountingTwice() {
        // Hier est clos : sans ce rafraîchissement, juste après minuit UTC, le dernier daterait d'avant
        // minuit et hier serait encore lu en direct (échec du 17/11/2026 à 00 h 00 min 57 s UTC)
        readings.refreshClosedDays();
        LocalDate yesterday = today().minusDays(1);
        clock.advance(Duration.ofDays(-1));
        aNewClientBuysOneApple();
        clock.reset();

        // Écrit après le dernier rafraîchissement mais daté d'hier : il attend le suivant
        long beforeRefresh =
                day(statistics(2, "REAL"), yesterday).get("ordersPlaced").asLong();
        readings.refreshClosedDays();
        JsonNode afterRefresh = statistics(2, "REAL");

        assertThat(day(afterRefresh, yesterday).get("ordersPlaced").asLong()).isEqualTo(beforeRefresh + 1);
        assertThat(Instant.parse(afterRefresh.get("closedUntil").asString()))
                .isEqualTo(today().atStartOfDay(ZoneOffset.UTC).toInstant());
        // Un second rafraîchissement ne compte rien deux fois
        readings.refreshClosedDays();
        assertThat(day(statistics(2, "REAL"), yesterday).get("ordersPlaced").asLong())
                .isEqualTo(beforeRefresh + 1);
    }

    @Test
    void justAfterMidnightTheDayThatEndedIsReadLiveUntilTheNextRefreshAndCountedOnce() {
        readings.refreshClosedDays();
        // Le dernier rafraîchissement date d'avant minuit : hier n'est pas encore clos
        jdbc.sql("UPDATE core.statistics_refreshes SET closed_until = closed_until - interval '1 day' WHERE id = 1")
                .update();
        LocalDate yesterday = today().minusDays(1);
        long before = day(statistics(2, "REAL"), yesterday).get("ordersPlaced").asLong();
        clock.advance(Duration.ofDays(-1));
        aNewClientBuysOneApple();
        clock.reset();

        // Lu en direct : compté tout de suite
        assertThat(day(statistics(2, "REAL"), yesterday).get("ordersPlaced").asLong())
                .isEqualTo(before + 1);
        // Puis clos par le rafraîchissement suivant, sans compter deux fois
        readings.refreshClosedDays();
        assertThat(day(statistics(2, "REAL"), yesterday).get("ordersPlaced").asLong())
                .isEqualTo(before + 1);
    }

    @Test
    void theLimitReadForTheCatchUpCheckIsTheOneOfTheLastRefresh() {
        // La vérification des cinq minutes (ADR-109 D22) lit cette limite pour savoir si un jour s'est clos
        readings.refreshClosedDays();
        Instant startOfToday = today().atStartOfDay(ZoneOffset.UTC).toInstant();
        assertThat(readings.closedUntil()).isEqualTo(startOfToday);

        jdbc.sql("UPDATE core.statistics_refreshes SET closed_until = closed_until - interval '1 day' WHERE id = 1")
                .update();
        assertThat(readings.closedUntil()).isEqualTo(startOfToday.minus(Duration.ofDays(1)));
        readings.refreshClosedDays();
    }

    @Test
    void thePeriodIsBoundedAndEveryDayIsShown() {
        JsonNode statistics = statistics(500, "ALL");

        assertThat(statistics.get("days")).hasSize(180);
        assertThat(statistics.get("lastDay").asString()).isEqualTo(today().toString());
        assertThat(statistics.get("firstDay").asString())
                .isEqualTo(today().minusDays(179).toString());
    }

    @Test
    void onlyThoseWhoReadTheStatisticsSeeThem() {
        String trader = api.login(api.registerVerifiedClient("statistiques", "Curieux"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get(PATH, trader)).hasStatus(403);
        assertThat(api.get(PATH, adminToken)).hasStatusOk();
    }
}
