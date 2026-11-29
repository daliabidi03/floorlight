package tn.esprit.floorlight.commandcenter.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.BankSolvency;
import tn.esprit.floorlight.commandcenter.domain.Intelligence.StressPreview;
import tn.esprit.floorlight.commandcenter.domain.MarketPulse;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.ScriptedRelayedReadings;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Le Command Center en une lecture (EXT-243, B.7) sur une vraie base : chaque zone pour qui la lit
 * déjà, rien de plus (RBAC), le jeton de l'utilisateur passé aux autres services, une zone en panne
 * qui n'empêche pas les autres, et le cache court par utilisateur.
 */
@IntegrationTest
class CommandCenterApiIntegrationTest {

    private static final String PATH = "/api/v1/dashboard/command-center";
    private static final LocalDate LAST_SESSION = LocalDate.of(2026, 11, 27);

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
    private ScriptedRelayedReadings relayed;

    private ApiClient api;

    @BeforeEach
    void setUp() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        relayed.reset();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        relayed.willAnswerPulse(pulseWithAMover("AAPL", 0.115));
    }

    private static MarketPulse pulseWithAMover(String symbol, double change) {
        MarketPulse.Mover mover = new MarketPulse.Mover(
                symbol,
                "Apple",
                Optional.of("EQUITY"),
                Optional.of("NASDAQ"),
                "USD",
                Optional.of("YAHOO_FINANCE"),
                Optional.of("Yahoo Finance"),
                Optional.of(111.5),
                Optional.of(LAST_SESSION),
                Optional.of(change),
                Optional.of(3.0),
                false,
                List.of());
        return new MarketPulse(
                Optional.of(Instant.parse("2026-11-27T21:15:00Z")),
                "REAL_DELAYED",
                Optional.of(new MarketPulse.Regime(
                        "RISING",
                        Optional.of("MODERATE"),
                        Optional.of("LOW"),
                        1,
                        Optional.of(0.58),
                        Optional.of(0.021),
                        Optional.of(0.149),
                        List.of("SPX", "SX5E", "CAC40"),
                        20)),
                new MarketPulse.Breadth(612, 441, 3, Optional.of(0.581)),
                Optional.empty(),
                998,
                List.of(),
                List.of(mover),
                List.of(),
                List.of());
    }

    /** Un nouveau client, son portefeuille et une Apple achetée ; rend son jeton. */
    private String aClientWithOneApple() {
        String token = api.login(api.registerVerifiedClient("tableau", "Command Center"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        String portfolioId = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Principal", "referenceCurrency", "USD", "initialCapital", "10000"),
                        token))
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
                        token,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
        return token;
    }

    @Test
    void aLearnerReadsTheMarketsHisPositionTheRadarAndHisNextStepsAtOnce() {
        String token = aClientWithOneApple();

        JsonNode center = api.body(api.get(PATH, token));

        assertThat(center.path("pulse").path("regime").path("direction").asString())
                .isEqualTo("RISING");
        JsonNode active = center.path("position").path("active");
        assertThat(active.path("portfolio").path("name").asString()).isEqualTo("Principal");
        assertThat(active.path("positionCount").asInt()).isEqualTo(1);
        assertThat(active.path("assetClassCount").asInt()).isEqualTo(1);
        // La plus forte variation du jour est une position détenue : elle le dit
        JsonNode move = center.path("radar").get(0);
        assertThat(move.path("kind").asString()).isEqualTo("MOVE");
        assertThat(move.path("isHeld").asBoolean()).isTrue();
        // Un client lit l'Académie : sa leçon à reprendre vient en premier
        assertThat(center.path("nextSteps").get(0).path("kind").asString()).isEqualTo("LESSON");
        assertThat(center.path("nextSteps").get(1).path("kind").asString()).isEqualTo("ANALYZE_INSTRUMENT");
        assertThat(center.path("nextSteps")
                        .get(1)
                        .path("instrument")
                        .path("symbol")
                        .asString())
                .isEqualTo("AAPL");
    }

    @Test
    void theOtherServicesAreReadWithTheUsersOwnToken() {
        String token = aClientWithOneApple();

        assertThat(api.get(PATH, token)).hasStatusOk();

        assertThat(relayed.receivedTokens()).isNotEmpty().allMatch(token::equals);
    }

    @Test
    void anAnalystWithoutPortfolioSeesTheMarketsButNoPosition() {
        String analyst = api.login("analyste@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        relayed.willAnswerPublishedStressTest(new StressPreview(
                "run",
                "Hausse des taux",
                "Hausse des taux",
                Instant.parse("2026-11-25T00:04:06Z"),
                true,
                0.10,
                List.of(new BankSolvency("TN-ZITOUNA", "Banque Zitouna", 0.1538, 0.0709))));

        JsonNode center = api.body(api.get(PATH, analyst));

        assertThat(center.path("pulse").isObject()).isTrue();
        assertThat(center.path("position").isNull()).isTrue();
        assertThat(center.path("intelligence")
                        .path("stressTest")
                        .path("banks")
                        .get(0)
                        .path("worstSolvency")
                        .asDouble())
                .isEqualTo(0.0709);
    }

    @Test
    void aServiceDownLeavesItsZoneEmptyAndTheOthersShown() {
        String token = aClientWithOneApple();
        relayed.marketEngineIsDown();

        JsonNode center = api.body(api.get(PATH, token));

        assertThat(center.path("pulse").isNull()).isTrue();
        assertThat(center.path("position").path("active").path("positionCount").asInt())
                .isEqualTo(1);
    }

    @Test
    void aSlowServiceLeavesItsZoneEmptyWithinTheGatewayTimeout() {
        // Relecture n° 2 : ai-service accepte la connexion et ne répond qu'au bout de 9 s ; la réponse
        // arrive avant les 10 s du gateway, l'espace d'intelligence sans prédiction
        String token = aClientWithOneApple();
        relayed.aiServiceAnswersAfter(Duration.ofSeconds(9));
        long started = System.nanoTime();

        JsonNode center = api.body(api.get(PATH, token));

        assertThat(Duration.ofNanos(System.nanoTime() - started)).isLessThan(Duration.ofSeconds(9));
        assertThat(center.path("intelligence").path("prediction").isNull()).isTrue();
        assertThat(center.path("position").path("active").path("positionCount").asInt())
                .isEqualTo(1);
    }

    @Test
    void aReadWithAMissingZoneIsNotKeptInTheCache() {
        String token = aClientWithOneApple();
        relayed.marketEngineIsDown();
        assertThat(api.get(PATH, token)).hasStatusOk();
        int calls = relayed.receivedTokens().size();

        assertThat(api.get(PATH, token)).hasStatusOk();

        // Le pouls manquait : le second affichage relit tout au lieu de garder la zone vide 15 s
        assertThat(relayed.receivedTokens().size()).isGreaterThan(calls);
    }

    @Test
    void aRecentAnomalyOfAHeldPositionEntersTheRadar() {
        relayed.willAnswerAnomaly(LocalDate.now(), 4.1);
        String token = aClientWithOneApple();

        JsonNode center = api.body(api.get(PATH, token));

        assertThat(center.path("radar").findValuesAsString("kind")).contains("ANOMALY");
    }

    @Test
    void aSecondReadWithinFifteenSecondsComesFromTheCache() {
        String token = aClientWithOneApple();
        assertThat(api.get(PATH, token)).hasStatusOk();
        int calls = relayed.receivedTokens().size();

        assertThat(api.get(PATH, token)).hasStatusOk();

        assertThat(relayed.receivedTokens()).hasSize(calls);
    }

    @Test
    void aPortfolioOfSomeoneElseIsNeverShown() {
        String owner = aClientWithOneApple();
        String ownerPortfolio = api.body(api.get(PATH, owner))
                .path("position")
                .path("active")
                .path("portfolio")
                .path("id")
                .asString();
        String stranger = api.login(api.registerVerifiedClient("tableau", "Curieux"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        JsonNode center = api.body(api.get(PATH + "?portfolioId=" + ownerPortfolio, stranger));

        assertThat(center.path("position").path("portfolios")).isEmpty();
        assertThat(center.path("position").path("active").isNull()).isTrue();
    }

    @Test
    void aVisitorIsRefused() {
        assertThat(mockMvc.get().uri(PATH)).hasStatus(401);
    }
}
