package tn.esprit.floorlight.challenges.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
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
 * Les défis vérifiés sur le vrai compte (FOR-06, ADR-026 D5-D7) : ordres, protection, leçons et
 * inscription remplissent leurs défis ; une réussite gardée reste acquise ; l'export la contient.
 */
@IntegrationTest
class ChallengeIntegrationTest {

    private static final String ROUTE = "/api/v1/me/challenges";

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
    private JdbcTemplate jdbc;

    private ApiClient api;
    private String learner;
    private String portfolioId;

    @BeforeEach
    void openALearner() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        clock.reset();
        model.reset();
        learner = api.login(api.registerVerifiedClient("defis", "Élève des défis"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        MarketQuotes.publish(quotes, "MSFT", "100");
        MarketQuotes.publish(quotes, "EURUSD", "1.10");
        portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Défis", "referenceCurrency", "USD", "initialCapital", "10000"),
                        learner))
                .get("id")
                .asString();
    }

    @AfterEach
    void restore() {
        clock.reset();
        model.reset();
    }

    private void buy(String symbol, String quantity) {
        assertThat(api.post(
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
                        learner,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
    }

    private static JsonNode challenge(JsonNode challenges, String code) {
        for (JsonNode challenge : challenges.get("challenges")) {
            if (challenge.get("code").asString().equals(code)) {
                return challenge;
            }
        }
        throw new AssertionError("défi absent : " + code);
    }

    private String openCompetition() {
        String instructorEmail = DemoAccountsService.DEMO_ACCOUNTS.stream()
                .filter(account -> account.role() == Role.INSTRUCTOR)
                .findFirst()
                .orElseThrow()
                .email();
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String instructor =
                api.login(instructorEmail, TestKeys.DEMO_ACCOUNTS_PASSWORD).accessToken();
        Instant startsAt = clock.instant().plus(Duration.ofHours(1));
        Map<String, Object> competition = new HashMap<>();
        competition.put("title", "Concours des défis");
        competition.put("description", "Un concours pour le test des défis.");
        competition.put("rules", "Aucune règle particulière.");
        competition.put("startsAt", startsAt.toString());
        competition.put("endsAt", startsAt.plus(Duration.ofDays(1)).toString());
        competition.put("initialCapital", "10000");
        competition.put("referenceCurrency", "USD");
        String competitionId = api.body(api.post("/api/v1/competitions", competition, instructor))
                .get("id")
                .asString();
        // Un concours naît brouillon (EXT-156) : publié, les élèves s'y inscrivent
        api.post("/api/v1/competitions/" + competitionId + "/publication", Map.of(), instructor);
        return competitionId;
    }

    @Test
    void aNewAccountStartsEveryChallengeAtZero() {
        JsonNode challenges = api.body(api.get(ROUTE, learner));

        assertThat(challenges.get("challenges").size()).isEqualTo(9);
        assertThat(challenges.get("badgeCount").asInt()).isZero();
        JsonNode firstTrade = challenge(challenges, "FIRST_TRADE");
        assertThat(firstTrade.get("progress").asInt()).isZero();
        assertThat(firstTrade.get("target").asInt()).isEqualTo(1);
        assertThat(firstTrade.get("isCompleted").asBoolean()).isFalse();
        assertThat(firstTrade.get("achievedAt").isNull()).isTrue();
        assertThat(firstTrade.get("badge").get("name").asString()).isEqualTo("Premier pas");
        assertThat(api.get(ROUTE, null)).hasStatus(401);
    }

    @Test
    void tradesAProtectionLessonsAndAnEntryFillTheirChallenges() {
        buy("MSFT", "10");
        buy("EURUSD", "1000");
        assertThat(api.put(
                        "/api/v1/protections",
                        Map.of("portfolioId", portfolioId, "symbol", "MSFT", "stopLossPrice", "95"),
                        learner))
                .hasStatusOk();
        JsonNode lessons = api.body(api.get("/api/v1/courses", learner))
                .get("courses")
                .get(0)
                .get("lessons");
        for (int index = 0; index < 5; index++) {
            String slug = lessons.get(index).get("slug").asString();
            assertThat(api.post("/api/v1/lessons/" + slug + "/read", Map.of(), learner))
                    .hasStatus(204);
        }
        String competitionId = openCompetition();
        assertThat(api.post("/api/v1/competitions/" + competitionId + "/entries", Map.of(), learner))
                .hasStatus(201);

        JsonNode challenges = api.body(api.get(ROUTE, learner));

        assertThat(challenge(challenges, "FIRST_TRADE").get("isCompleted").asBoolean())
                .isTrue();
        assertThat(challenge(challenges, "FIRST_TRADE").get("achievedAt").isNull())
                .isFalse();
        // Une action et une devise : deux classes d'actifs sur quatre
        assertThat(challenge(challenges, "FOUR_MARKETS").get("progress").asInt())
                .isEqualTo(2);
        assertThat(challenge(challenges, "TEN_TRADES").get("progress").asInt()).isEqualTo(2);
        assertThat(challenge(challenges, "SAFETY_NET").get("isCompleted").asBoolean())
                .isTrue();
        assertThat(challenge(challenges, "FIVE_LESSONS").get("isCompleted").asBoolean())
                .isTrue();
        assertThat(challenge(challenges, "COMPETITOR").get("isCompleted").asBoolean())
                .isTrue();
        assertThat(challenges.get("badgeCount").asInt()).isEqualTo(4);
        String userId = api.body(api.get("/api/v1/me", learner)).get("id").asString();
        assertThat(jdbc.queryForObject(
                        "SELECT count(*) FROM core.challenge_completions WHERE user_id = ?::uuid",
                        Integer.class,
                        userId))
                .isEqualTo(4);

        JsonNode arena = api.body(api.get("/api/v1/me/export", learner)).get("arene");
        assertThat(arena.get("competitionEntries").get(0).get("competition").asString())
                .isEqualTo("Concours des défis");
        assertThat(arena.get("challengesCompleted").size()).isEqualTo(4);
    }

    @Test
    void aKeptCompletionStaysEvenWhenTheHistoryNoLongerShowsIt() {
        String userId = api.body(api.get("/api/v1/me", learner)).get("id").asString();
        Instant wonAt = Instant.parse("2026-10-30T17:00:00Z");
        jdbc.update(
                "INSERT INTO core.challenge_completions (user_id, challenge_code, achieved_at, recorded_at)"
                        + " VALUES (?::uuid, 'PODIUM', ?, ?)",
                userId,
                Timestamp.from(wonAt),
                Timestamp.from(wonAt));

        JsonNode challenges = api.body(api.get(ROUTE, learner));

        JsonNode podium = challenge(challenges, "PODIUM");
        assertThat(podium.get("isCompleted").asBoolean()).isTrue();
        assertThat(podium.get("progress").asInt()).isEqualTo(1);
        assertThat(Instant.parse(podium.get("achievedAt").asString())).isEqualTo(wonAt);
        assertThat(challenges.get("badgeCount").asInt()).isEqualTo(1);
    }
}
