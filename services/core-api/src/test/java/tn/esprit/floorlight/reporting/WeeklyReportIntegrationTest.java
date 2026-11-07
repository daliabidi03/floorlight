package tn.esprit.floorlight.reporting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve.Benchmark;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve.ValuePoint;
import tn.esprit.floorlight.reporting.application.WeeklyReportJob;
import tn.esprit.floorlight.reporting.domain.ReportWeek;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tn.esprit.floorlight.support.ScriptedPerformanceCalculator;
import tn.esprit.floorlight.support.ScriptedReportRenderer;
import tn.esprit.floorlight.support.ScriptedRiskCalculator;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Rapport hebdomadaire (EXT-12) : un portefeuille en dollars, une semaine qui passe de 10 000 à
 * 11 000 USD, soit +10 %, contre +2 % pour l'indice (100 à 102).
 */
@IntegrationTest
class WeeklyReportIntegrationTest {

    private static final Duration TWO_WEEKS = Duration.ofDays(14);
    private static final int ENOUGH_TICKS = 5_000;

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
    private ScriptedPerformanceCalculator performance;

    @Autowired
    private ScriptedRiskCalculator risk;

    @Autowired
    private ScriptedReportRenderer renderer;

    @Autowired
    private WeeklyReportJob job;

    @Autowired
    private TestClock clock;

    private ApiClient api;
    private String email;
    private String trader;
    private String portfolio;

    @BeforeEach
    void openPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        email = api.registerVerifiedClient("rapport", "Trader");
        trader = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
        model.reset();
        performance.reset();
        risk.reset();
        renderer.setUnavailable(false);
        MarketQuotes.publish(quotes, "AAPL", "100");
        portfolio = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Rapport", "referenceCurrency", "USD", "initialCapital", "10000"),
                        trader))
                .get("id")
                .asString();
    }

    @AfterEach
    void backToToday() {
        clock.reset();
    }

    /** Le temps passe : l'ancien jeton d'accès a expiré, le client se reconnecte. */
    private void timePasses(Duration duration) {
        clock.advance(duration);
        trader = api.login(email, ApiClient.STRONG_PASSWORD).accessToken();
    }

    private void expectAWeekFromTenToElevenThousand(Clock now) {
        ReportWeek week = ReportWeek.lastCompleteAt(now.instant());
        LocalDate before = week.firstDay().minusDays(3);
        LocalDate lastFriday = week.lastDay().minusDays(2);
        performance.thenAnswer(new PerformanceCurve(
                "USD",
                List.of(new ValuePoint(before, 10_000), new ValuePoint(lastFriday, 11_000)),
                new Benchmark("SPY", "S&P 500", false),
                List.of(new ValuePoint(before, 100), new ValuePoint(lastFriday, 102)),
                List.of(),
                List.of(),
                "REAL_DELAYED",
                List.of(),
                false));
    }

    private MvcTestResult produce(String token) {
        return api.post("/api/v1/portfolios/" + portfolio + "/weekly-report", Map.of(), token);
    }

    private JsonNode myReports() {
        return api.body(api.get("/api/v1/weekly-reports", trader));
    }

    @Test
    void aPortfolioOpenedThisWeekHasNoReportYet() {
        MvcTestResult answer = produce(trader);

        assertThat(answer).hasStatus(422);
        assertThat(api.body(answer).get("code").asString()).isEqualTo("PORTFOLIO_TOO_RECENT");
    }

    @Test
    void aReportIsProducedOncePerWeekAndRangedForItsOwner() {
        timePasses(TWO_WEEKS);
        expectAWeekFromTenToElevenThousand(clock);

        String first = api.body(produce(trader)).get("id").asString();
        String second = api.body(produce(trader)).get("id").asString();

        assertThat(second).isEqualTo(first);
        assertThat(myReports()).hasSize(1);
        assertThat(myReports().get(0).get("portfolioName").asString()).isEqualTo("Rapport");
    }

    @Test
    void theContentIsWhatTheModulesSaidOfTheWeek() {
        timePasses(TWO_WEEKS);
        expectAWeekFromTenToElevenThousand(clock);
        String reportId = api.body(produce(trader)).get("id").asString();

        MvcTestResult pdf = api.get("/api/v1/weekly-reports/" + reportId + "/report.pdf", trader);

        assertThat(pdf).hasStatusOk().hasContentType("application/pdf");
        JsonNode content = jsonMapper.readTree(renderer.lastContent());
        JsonNode summary = content.get("summary");
        assertThat(summary.get("weekReturn").asDouble()).isCloseTo(0.1, within(1e-9));
        assertThat(summary.get("benchmarkReturn").asDouble()).isCloseTo(0.02, within(1e-9));
        assertThat(summary.get("benchmarkName").asString()).isEqualTo("S&P 500");
        assertThat(content.get("marketMode").asString()).isEqualTo("REAL_DELAYED");
        assertThat(content.get("isDemoAccount").asBoolean()).isFalse();
        assertThat(content.get("orders").get("executedCount").asInt()).isZero();
    }

    @Test
    void nobodyElseProducesOrReadsThisReport() {
        timePasses(TWO_WEEKS);
        String stranger = api.login(api.registerVerifiedClient("rapport-tiers", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        String reportId = api.body(produce(trader)).get("id").asString();

        assertThat(produce(stranger)).hasStatus(404);
        assertThat(api.get("/api/v1/weekly-reports/" + reportId + "/report.pdf", stranger))
                .hasStatus(404);
        assertThat(api.body(api.get("/api/v1/weekly-reports", stranger))).isEmpty();
    }

    @Test
    void aRendererDownIsSaidAndTheReportStaysRanged() {
        timePasses(TWO_WEEKS);
        String reportId = api.body(produce(trader)).get("id").asString();
        renderer.setUnavailable(true);

        assertThat(api.get("/api/v1/weekly-reports/" + reportId + "/report.pdf", trader))
                .hasStatus(503);
        assertThat(myReports()).hasSize(1);
    }

    @Test
    void theJobProducesEachReportWithoutAnyActionOfTheUser() {
        timePasses(Duration.ofDays(35));

        for (int tick = 0; tick < ENOUGH_TICKS && myReports().isEmpty(); tick++) {
            job.produceNextReport();
        }

        assertThat(myReports()).hasSize(1);
        assertThat(UUID.fromString(myReports().get(0).get("portfolioId").asString()))
                .isEqualTo(UUID.fromString(portfolio));
    }

    @Test
    void aPerformanceOutageOnlyPostponesTheJob() {
        timePasses(Duration.ofDays(70));
        performance.setUnavailable(true);

        job.produceNextReport();

        performance.setUnavailable(false);
        assertThat(myReports()).isEmpty();
    }
}
