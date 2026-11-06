package tn.esprit.floorlight.market;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import io.micrometer.core.instrument.MeterRegistry;
import java.time.Duration;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.support.IntegrationTest;

/** Cotations reçues de Redis puis servies par l'API (UI-06, ADR-002 D5), sur Redis et PostgreSQL réels. */
@IntegrationTest
class QuoteRestIntegrationTest {

    /** Chaque test a son propre symbole : le cache des cotations est partagé par les tests. */
    static final String QUOTE_MESSAGE = """
            {"schemaVersion": 1, "symbol": "%s", "price": "335.80", "previousClose": "335.79",
             "open": "335.70", "high": "336.00", "low": "335.50", "volume": 2500, "sequence": %d,
             "generatedAt": "2026-10-27T14:00:0%dZ", "source": "SIMULATED"}
            """;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private StringRedisTemplate redis;

    @Autowired
    private MeterRegistry meterRegistry;

    @Autowired
    private AccessTokenIssuer tokens;

    private String bearer(String... permissions) {
        String token = tokens.issue(UUID.randomUUID(), Set.of("TRADER"), Set.of(permissions), AccountType.CLIENT)
                .value();
        return "Bearer " + token;
    }

    @Test
    void aQuotePublishedOnRedisIsServedWithExactAmounts() {
        redis.convertAndSend("market.ticks.JPM", QUOTE_MESSAGE.formatted("JPM", 7, 1));

        await().atMost(Duration.ofSeconds(5))
                .untilAsserted(() -> assertThat(mockMvc.get()
                                .uri("/api/v1/quotes/JPM")
                                .header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                        .hasStatusOk());
        assertThat(mockMvc.get().uri("/api/v1/quotes/JPM").header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .bodyJson()
                .isLenientlyEqualTo("""
                        {"symbol": "JPM", "price": "335.80", "previousClose": "335.79", "change": "0.01",
                         "changeRatio": "0.000030", "volume": 2500, "sequence": 7, "source": "SIMULATED",
                         "generatedAt": "2026-10-27T14:00:01Z", "quotedAt": "2026-10-27T14:00:01Z"}
                        """);
    }

    @Test
    void anOlderQuoteNeverReplacesANewerOne() {
        double receivedBefore = receivedQuotes();
        redis.convertAndSend("market.ticks.IBM", QUOTE_MESSAGE.formatted("IBM", 20, 5));
        await().atMost(Duration.ofSeconds(5))
                .untilAsserted(() -> assertThat(mockMvc.get()
                                .uri("/api/v1/quotes/IBM")
                                .header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                        .bodyJson()
                        .extractingPath("$.sequence")
                        .isEqualTo(20));

        // Plus ancienne (générée à 14:00:04, avant celle de 14:00:05) : ignorée
        redis.convertAndSend("market.ticks.IBM", QUOTE_MESSAGE.formatted("IBM", 21, 4));

        assertThat(mockMvc.get().uri("/api/v1/quotes/IBM").header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .bodyJson()
                .extractingPath("$.sequence")
                .isEqualTo(20);
        // Compteur des cotations retenues (page d'accueil, ADR-015) : la plus ancienne n'y entre pas
        await().atMost(Duration.ofSeconds(2))
                .untilAsserted(
                        () -> assertThat(receivedQuotes() - receivedBefore).isEqualTo(1.0));
    }

    /** Variation de 2 % (hausse) ou de -3 % (baisse) : la clôture de la veille fait la variation. */
    private static final String MOVE_MESSAGE = """
            {"schemaVersion": 1, "symbol": "%s", "price": "%s", "previousClose": "100", "open": "100",
             "high": "103", "low": "97", "volume": 10, "sequence": %d,
             "generatedAt": "2026-10-27T14:00:%02dZ", "source": "REAL_DELAYED"}
            """;

    @Test
    void onlyTheAskedQuotesAreServedAndTheStrongestMovesComeFirst() {
        redis.convertAndSend("market.ticks.MV-UP", MOVE_MESSAGE.formatted("MV-UP", "102", 1, 1));
        redis.convertAndSend("market.ticks.MV-DOWN", MOVE_MESSAGE.formatted("MV-DOWN", "97", 1, 2));
        await().atMost(Duration.ofSeconds(5))
                .untilAsserted(() -> assertThat(mockMvc.get()
                                .uri("/api/v1/quotes?symbol=MV-UP&symbol=MV-DOWN&symbol=ZZZ")
                                .header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                        .bodyJson()
                        .extractingPath("$[*].symbol")
                        .asArray()
                        .containsExactly("MV-UP", "MV-DOWN"));

        // -3 % puis +2 % : la plus forte variation, à la baisse, d'abord
        assertThat(mockMvc.get()
                        .uri("/api/v1/quotes/movers?count=50")
                        .header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .bodyJson()
                .extractingPath("$[0:2].symbol")
                .asArray()
                .containsExactly("MV-DOWN", "MV-UP");
        assertThat(mockMvc.get()
                        .uri("/api/v1/quotes/movers?count=51")
                        .header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .hasStatus(400);
        assertThat(mockMvc.get()
                        .uri("/api/v1/quotes?symbol=ko.pa")
                        .header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .hasStatus(400);
    }

    private double receivedQuotes() {
        return meterRegistry.counter("floorlight.quotes.received").count();
    }

    @Test
    void readingQuotesRequiresTheMarketReadPermission() {
        assertThat(mockMvc.get().uri("/api/v1/quotes").header(HttpHeaders.AUTHORIZATION, bearer("academy:learn")))
                .hasStatus(403);
        assertThat(mockMvc.get().uri("/api/v1/quotes")).hasStatus(401);
    }

    @Test
    void anUnknownOrMalformedSymbolIsAProblem() {
        assertThat(mockMvc.get().uri("/api/v1/quotes/ZZZ").header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .hasStatus(404)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("QUOTE_NOT_FOUND");
        assertThat(mockMvc.get().uri("/api/v1/quotes/ko.pa").header(HttpHeaders.AUTHORIZATION, bearer("market:read")))
                .hasStatus(400);
    }
}
