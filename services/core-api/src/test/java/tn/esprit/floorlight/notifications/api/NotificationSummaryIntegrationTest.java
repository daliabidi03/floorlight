package tn.esprit.floorlight.notifications.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.market.domain.Quote;
import tn.esprit.floorlight.market.domain.QuoteReceived;
import tn.esprit.floorlight.market.domain.QuoteSource;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * La barre du haut en une lecture (NFR-01, ADR-094) : la cloche et les alertes de prix, telles que
 * leurs deux lectures séparées les donnent, et seulement les miennes.
 */
@IntegrationTest
class NotificationSummaryIntegrationTest {

    private static final String ROUTE = "/api/v1/me/notifications/summary";
    private static final AtomicLong QUOTE_SEQUENCE = new AtomicLong(System.currentTimeMillis());

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer identityMailer;

    @Autowired
    private ApplicationEventPublisher events;

    private ApiClient api;
    private String token;

    @BeforeEach
    void signInANewClient() {
        api = new ApiClient(mockMvc, jsonMapper, identityMailer);
        token = api.login(api.registerVerifiedClient("barre", "Barre du haut"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    /** Un cours reçu, comme le publie le module du marché. */
    private void quote(String symbol, String price) {
        Instant now = Instant.now();
        BigDecimal value = new BigDecimal(price);
        events.publishEvent(new QuoteReceived(new Quote(
                symbol,
                value,
                value,
                value,
                value,
                value,
                0,
                QUOTE_SEQUENCE.incrementAndGet(),
                now,
                now,
                QuoteSource.SIMULATED)));
    }

    @Test
    void theSummaryGivesWhatTheTwoSeparateReadsGive() {
        quote("AAPL", "200");
        assertThat(api.post(
                        "/api/v1/me/price-alerts",
                        Map.of("symbol", "AAPL", "direction", "ABOVE", "threshold", "250"),
                        token))
                .hasStatus(201);

        JsonNode summary = api.body(api.get(ROUTE, token));

        assertThat(summary.get("unreadCount"))
                .isEqualTo(api.body(api.get("/api/v1/me/notifications/unread-count", token))
                        .get("unreadCount"));
        assertThat(summary.get("priceAlerts")).isEqualTo(api.body(api.get("/api/v1/me/price-alerts", token)));
        assertThat(summary.get("priceAlerts")).hasSize(1);
    }

    @Test
    void anotherAccountSeesOnlyItsOwnAlerts() {
        quote("AAPL", "200");
        api.post("/api/v1/me/price-alerts", Map.of("symbol", "AAPL", "direction", "ABOVE", "threshold", "260"), token);
        String other = api.login(api.registerVerifiedClient("autre-barre", "Autre"), ApiClient.STRONG_PASSWORD)
                .accessToken();

        assertThat(api.body(api.get(ROUTE, other)).get("priceAlerts")).isEmpty();
    }

    @Test
    void theSummaryNeedsASession() {
        assertThat(mockMvc.get().uri(ROUTE).exchange()).hasStatus(401);
    }
}
