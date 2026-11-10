package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Supervision (ADM-12) sur une vraie base et un vrai Redis : l'état publié par le fil des prix et
 * par la collecte des actualités, la base de core-api ; Prometheus ne tourne pas pendant les tests.
 */
@IntegrationTest
class SupervisionApiIntegrationTest {

    private static final String PATH = "/api/v1/admin/supervision";
    private static final List<String> KEYS = List.of("market:status", "news:status");

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private StringRedisTemplate redis;

    private ApiClient api;
    private String adminToken;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    @AfterEach
    void forgetPublishedStates() {
        redis.delete(KEYS);
    }

    private static JsonNode source(JsonNode supervision, String code) {
        return StreamSupport.stream(supervision.get("sources").spliterator(), false)
                .filter(source -> source.get("code").asString().equals(code))
                .findFirst()
                .orElseThrow();
    }

    @Test
    void theSourcesAreJudgedOnWhatTheyPublish() {
        // Formats publiés par market-engine (quote_channels.py, news_status.py)
        String now = Instant.now().toString();
        redis.opsForValue().set("market:status", """
                {"schemaVersion": 1, "mode": "REAL_DELAYED", "heartbeatAt": "%s",
                 "realDelayed": {"providers": [
                   {"provider": "BCT", "name": "Banque centrale de Tunisie", "lastSuccessAt": "%s",
                    "fallbackReason": null, "fallbackSince": null, "retryAt": null,
                    "instruments": 12, "realPrices": 12},
                   {"provider": "YAHOO_FINANCE", "name": "Yahoo Finance", "lastSuccessAt": null,
                    "fallbackReason": "QUOTA", "fallbackSince": "%s", "retryAt": null,
                    "instruments": 990, "realPrices": 985, "notFound": ["ZZZ"]}]}}
                """.formatted(now, now, now));
        redis.opsForValue().set("news:status", """
                {"heartbeatAt": "%s", "lastRunAt": "%s", "feedsRead": 2, "feedsFailed": ["FED_PRESS"]}
                """.formatted(now.replace("Z", "+00:00"), now.replace("Z", "+00:00")));

        JsonNode supervision = api.body(api.get(PATH, adminToken));

        assertThat(source(supervision, "PRICE_FEED").get("state").asString()).isEqualTo("OK");
        assertThat(source(supervision, "BCT").get("state").asString()).isEqualTo("OK");
        JsonNode yahoo = source(supervision, "YAHOO_FINANCE");
        assertThat(yahoo.get("state").asString()).isEqualTo("DEGRADED");
        assertThat(yahoo.get("detail").asString())
                .isEqualTo("Fil interrompu (quota atteint) : ses instruments gardent leur dernier vrai cours, "
                        + "jamais un prix simulé.");
        assertThat(yahoo.get("instruments").asInt()).isEqualTo(990);
        assertThat(yahoo.get("realPrices").asInt()).isEqualTo(985);
        JsonNode news = source(supervision, "NEWS_FEED");
        assertThat(news.get("state").asString()).isEqualTo("DEGRADED");
        assertThat(news.get("detail").asString()).isEqualTo("1 flux sur 3 en échec : FED_PRESS.");
    }

    @Test
    void withoutPrometheusTheMeasuresAreSaidUnavailableAndTheDatabaseIsStillInspected() {
        JsonNode supervision = api.body(api.get(PATH, adminToken));

        JsonNode metrics = supervision.get("metrics");
        assertThat(metrics.get("isAvailable").asBoolean()).isFalse();
        assertThat(metrics.get("services")).isEmpty();
        assertThat(metrics.get("apiLatencyTargetMilliseconds").asInt()).isEqualTo(300);
        // Rien de publié : aucune source n'est dite vivante
        assertThat(source(supervision, "PRICE_FEED").get("state").asString()).isEqualTo("SILENT");

        JsonNode database = supervision.get("database");
        assertThat(database.get("sizeBytes").asLong()).isPositive();
        assertThat(database.get("isQueryTrackingAvailable").asBoolean()).isTrue();
        assertThat(database.get("slowQueries")).isNotEmpty();
        assertThat(database.get("defaultPartitionRows").toString())
                .contains("core.executions_default", "core.audit_logs_default");
        assertThat(StreamSupport.stream(database.get("defaultPartitionRows").spliterator(), false)
                        .mapToLong(partition -> partition.get("rows").asLong())
                        .sum())
                .isZero();
    }

    @Test
    void onlyThoseWhoSuperviseSeeIt() {
        String trader = api.login(api.registerVerifiedClient("supervision", "Curieux"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.get(PATH, trader)).hasStatus(403);
        assertThat(api.get(PATH, adminToken)).hasStatusOk();
    }
}
