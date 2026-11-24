package tn.esprit.floorlight.portfolio;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Portefeuille d'exemple de {@code task seed} (EXT-28, ADR-045) : ouvert une fois par compte par la
 * route interne de développement, visible et étiquetable par l'interface, hors de la limite ; retiré
 * puis remplacé quand ses chiffres ne sont pas sûrs (EXT-240, ADR-107 D4, AUD-01).
 */
@IntegrationTest
class ExamplePortfolioIntegrationTest {

    private static final String INTERNAL_ROUTE = "/internal/v1/example-portfolios";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private QuoteCache quotes;

    private ApiClient api;
    private String token;
    private String ownerId;

    @BeforeEach
    void openATraderSession() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        token = api.login(api.registerVerifiedClient("exemple", "Exemple"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        ownerId = api.body(api.get("/api/v1/me", token)).get("id").asString();
    }

    private JsonNode openExample() {
        return api.body(mockMvc.post()
                .uri(INTERNAL_ROUTE)
                .contentType(MediaType.APPLICATION_JSON)
                .content(api.json(Map.of("ownerId", ownerId)))
                .exchange());
    }

    @Test
    void theExamplePortfolioIsOpenedOnceAndShownWithItsKind() {
        JsonNode first = openExample();
        JsonNode again = openExample();

        assertThat(first.get("isNew").asBoolean()).isTrue();
        assertThat(again.get("isNew").asBoolean()).isFalse();
        assertThat(again.get("portfolioId").asString())
                .isEqualTo(first.get("portfolioId").asString());
        JsonNode listed = api.body(api.get("/api/v1/portfolios", token)).get(0);
        assertThat(listed.get("kind").asString()).isEqualTo("EXAMPLE");
        assertThat(listed.get("name").asString()).isEqualTo("Portefeuille d'exemple");
        assertThat(listed.get("cash").asString()).isEqualTo("100000.00");
    }

    @Test
    void theExampleDoesNotCountInThePersonalPortfolioLimit() {
        openExample();

        for (int index = 1; index <= 10; index++) {
            assertThat(api.post(
                            "/api/v1/portfolios",
                            Map.of("name", "Perso " + index, "referenceCurrency", "USD", "initialCapital", "1000"),
                            token))
                    .hasStatus(201);
        }
        assertThat(api.body(api.get("/api/v1/portfolios", token)).size()).isEqualTo(11);
    }

    private MvcTestResult retire(String portfolioId, String reason) {
        return mockMvc.post()
                .uri(INTERNAL_ROUTE + "/" + portfolioId + "/retirement")
                .contentType(MediaType.APPLICATION_JSON)
                .content(api.json(Map.of("reason", reason)))
                .exchange();
    }

    @Test
    void aRetiredExampleDisappearsWithItsExecutionsAndANewOneReplacesIt() {
        String retired = openExample().get("portfolioId").asString();
        MarketQuotes.publish(quotes, "PRV", "100");
        assertThat(api.post(
                        "/api/v1/orders",
                        Map.of(
                                "portfolioId", retired,
                                "symbol", "PRV",
                                "side", "BUY",
                                "orderType", "MARKET",
                                "quantity", "1",
                                "timeInForce", "DAY"),
                        token,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
        assertThat(api.body(api.get("/api/v1/executions", token))
                        .get("totalCount")
                        .asLong())
                .isEqualTo(1);

        assertThat(retire(retired, "Exécutions faites à des prix de rejeu (AUD-01)."))
                .hasStatus(204);

        // Invisible pour son titulaire, comme s'il n'existait pas ; gardé en base pour l'audit
        assertThat(api.get("/api/v1/portfolios/" + retired, token)).hasStatus(404);
        assertThat(api.body(api.get("/api/v1/portfolios", token)).size()).isZero();
        assertThat(api.body(api.get("/api/v1/executions", token))
                        .get("totalCount")
                        .asLong())
                .isZero();
        JsonNode replacement = openExample();
        assertThat(replacement.get("isNew").asBoolean()).isTrue();
        assertThat(replacement.get("portfolioId").asString()).isNotEqualTo(retired);
        JsonNode listed = api.body(api.get("/api/v1/portfolios", token));
        assertThat(listed.size()).isEqualTo(1);
        assertThat(listed.get(0).get("name").asString()).isEqualTo("Portefeuille d'exemple");
        // Retirer deux fois : le portefeuille n'est plus visible
        assertThat(retire(retired, "Encore.")).hasStatus(404);
    }

    @Test
    void onlyAnExamplePortfolioIsRetired() {
        String personal = api.body(api.post(
                        "/api/v1/portfolios",
                        Map.of("name", "Perso", "referenceCurrency", "USD", "initialCapital", "1000"),
                        token))
                .get("id")
                .asString();

        assertThat(retire(personal, "Essai.")).hasStatus(422);
        assertThat(api.get("/api/v1/portfolios/" + personal, token)).hasStatus(200);
    }

    @Test
    void theRouteNeedsAnOwner() {
        assertThat(mockMvc.post()
                        .uri(INTERNAL_ROUTE)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .hasStatus(400);
    }
}
