package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.challenges.application.CompetitionFinalizer;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.identity.domain.Role;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Statistiques de l'Arène sur une vraie base (ADM-11, ADR-026 D8) : un concours, deux inscrits
 * (un vrai client, un client de démonstration), un seul qui trade, puis le classement figé. La
 * base est partagée entre les tests : on suit ce concours-là, et l'écart des totaux.
 */
@IntegrationTest
class ArenaStatisticsIntegrationTest {

    private static final String ROUTE = "/api/v1/admin/statistics/arena?days=7";
    private static final String SYMBOL = "MSFT";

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
    private CompetitionFinalizer finalizer;

    @Autowired
    private JdbcTemplate jdbc;

    private ApiClient api;
    private String instructorEmail;
    private String aliceEmail;
    private String demoEmail;
    private String admin;
    private String instructor;
    private String alice;
    private String demo;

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
        aliceEmail = api.registerVerifiedClient("arene-stats-alice", "Alice S.");
        demoEmail = api.registerVerifiedClient("arene-stats-demo", "Démo S.");
        // Un client de démonstration (ADR-017) : compté à part dans les statistiques
        signIn();
        String demoId = api.body(api.get("/api/v1/me", demo)).get("id").asString();
        jdbc.update("UPDATE core.users SET is_demo = true, demo_cohort = 1 WHERE id = ?::uuid", demoId);
        MarketQuotes.publish(quotes, SYMBOL, "100");
    }

    /** Les jetons d'accès suivent l'horloge des tests : après l'avoir avancée, on se reconnecte. */
    private void signIn() {
        admin = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        instructor = api.login(instructorEmail, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
        alice = api.login(aliceEmail, ApiClient.STRONG_PASSWORD).accessToken();
        demo = api.login(demoEmail, ApiClient.STRONG_PASSWORD).accessToken();
    }

    @AfterEach
    void restore() {
        clock.reset();
        model.reset();
    }

    private JsonNode statistics(String population) {
        return api.body(api.get(ROUTE + "&population=" + population, admin));
    }

    private static JsonNode competition(JsonNode statistics, String id) {
        for (JsonNode competition : statistics.get("competitions")) {
            if (competition.get("id").asString().equals(id)) {
                return competition;
            }
        }
        throw new AssertionError("Concours absent des statistiques : " + id);
    }

    private static long challengeAccounts(JsonNode statistics, String code) {
        for (JsonNode challenge : statistics.get("challenges")) {
            if (challenge.get("code").asString().equals(code)) {
                return challenge.get("accounts").asLong();
            }
        }
        throw new AssertionError("Défi absent des statistiques : " + code);
    }

    @Test
    void aCompetitionIsCountedByPopulationTradedThenScored() {
        long entriesBefore = statistics("ALL").get("entries").asLong();
        long realEntriesBefore = statistics("REAL").get("entries").asLong();
        long competitorsBefore = challengeAccounts(statistics("ALL"), "COMPETITOR");

        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        Map<String, Object> draft = new HashMap<>();
        draft.put("title", "Statistiques " + UUID.randomUUID().toString().substring(0, 8));
        draft.put("description", "Une journée pour faire fructifier 10 000 USD.");
        draft.put("rules", "Toutes les classes d'actifs ; classement ajusté au risque.");
        draft.put("startsAt", startsAt.toString());
        draft.put("endsAt", startsAt.plus(Duration.ofDays(1)).toString());
        draft.put("initialCapital", "10000");
        draft.put("referenceCurrency", "USD");
        String competitionId = api.body(api.post("/api/v1/competitions", draft, instructor))
                .get("id")
                .asString();
        api.post("/api/v1/competitions/" + competitionId + "/publication", Map.of(), instructor);
        String alicePortfolio = api.body(
                        api.post("/api/v1/competitions/" + competitionId + "/entries", Map.of(), alice))
                .get("myEntry")
                .get("portfolioId")
                .asString();
        assertThat(api.post("/api/v1/competitions/" + competitionId + "/entries", Map.of(), demo))
                .hasStatus(201);

        // À venir : deux inscrits, un par population ; personne n'a encore tradé
        JsonNode all = statistics("ALL");
        JsonNode upcoming = competition(all, competitionId);
        assertThat(upcoming.get("status").asString()).isEqualTo("UPCOMING");
        assertThat(upcoming.get("participants").asLong()).isEqualTo(2);
        assertThat(upcoming.get("tradingParticipants").asLong()).isZero();
        assertThat(upcoming.get("bestScore").isNull()).isTrue();
        assertThat(all.get("entries").asLong()).isEqualTo(entriesBefore + 2);
        JsonNode real = statistics("REAL");
        assertThat(competition(real, competitionId).get("participants").asLong())
                .isEqualTo(1);
        assertThat(real.get("entries").asLong()).isEqualTo(realEntriesBefore + 1);
        assertThat(competition(statistics("DEMO"), competitionId)
                        .get("participants")
                        .asLong())
                .isEqualTo(1);

        // Pendant le concours : seule Alice trade, puis ouvre l'Arène (son défi « Dans l'arène »
        // est constaté) ; le client de démonstration ne l'ouvre pas : il n'est pas encore compté
        clock.advance(Duration.ofHours(2));
        signIn();
        Map<String, Object> ticket = new HashMap<>();
        ticket.put("portfolioId", alicePortfolio);
        ticket.put("symbol", SYMBOL);
        ticket.put("side", "BUY");
        ticket.put("orderType", "MARKET");
        ticket.put("quantity", "50");
        ticket.put("timeInForce", "GTC");
        // 50 MSFT à 100, 10 USD de commission : valeur 4 990 + 50 × 100 = 9 990 USD
        model.thenFill(SYMBOL, "100", "10");
        assertThat(api.post(
                        "/api/v1/orders",
                        ticket,
                        alice,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
        assertThat(api.get("/api/v1/me/challenges", alice)).hasStatus(200);
        JsonNode running = statistics("ALL");
        assertThat(competition(running, competitionId).get("status").asString()).isEqualTo("RUNNING");
        assertThat(competition(running, competitionId)
                        .get("tradingParticipants")
                        .asLong())
                .isEqualTo(1);
        assertThat(challengeAccounts(running, "COMPETITOR")).isEqualTo(competitorsBefore + 1);
        assertThat(running.get("challenges")).hasSize(9);

        // Après la fin : classement figé. Calcul à la main (F-ARN-01) : Alice, 9 990 pour 10 000,
        // rendement −0,1 %, drawdown 0,1 %, score −0,001 − ½ × 0,001 = −0,0015 ; le client de
        // démonstration, resté en liquidités, 0. Meilleur : 0 ; médiane de deux : (0 − 0,0015) / 2
        clock.advance(Duration.ofDays(1));
        signIn();
        finalizer.finalizeEndedCompetitions();
        JsonNode finished = competition(statistics("ALL"), competitionId);
        assertThat(finished.get("status").asString()).isEqualTo("FINISHED");
        assertThat(finished.get("bestScore").asDouble()).isZero();
        assertThat(finished.get("medianScore").asDouble()).isCloseTo(-0.00075, within(1e-12));
        assertThat(competition(statistics("REAL"), competitionId)
                        .get("bestScore")
                        .asDouble())
                .isCloseTo(-0.0015, within(1e-12));
    }

    @Test
    void onlyStatisticsReadersSeeTheArenaFigures() {
        assertThat(api.get(ROUTE, instructor)).hasStatus(403);
        assertThat(api.get(ROUTE, alice)).hasStatus(403);
        assertThat(api.get(ROUTE, admin)).hasStatus(200);
    }
}
