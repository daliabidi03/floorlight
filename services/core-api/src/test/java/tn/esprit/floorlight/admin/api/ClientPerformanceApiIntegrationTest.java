package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.market.application.QuoteCache;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.ManualTaskExecutor;
import tn.esprit.floorlight.support.MarketQuotes;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tn.esprit.floorlight.support.ScriptedExecutionModel;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les clients et leurs performances (ADM-09) sur une vraie base : un client ouvre 10 000 USD et
 * achète 10 Apple à 100 USD ; Apple passe à 150 USD : il vaut 10 500 USD, soit +5 %.
 */
@IntegrationTest
class ClientPerformanceApiIntegrationTest {

    private static final String PATH = "/api/v1/admin/client-performances";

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

    private ApiClient api;
    private String adminToken;
    private String trader;
    private String displayName;

    @BeforeEach
    void openAPortfolioAndBuyTenApples() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
        // Sans espace : la recherche passe telle quelle dans l'adresse
        displayName = "Perf-" + UUID.randomUUID().toString().substring(0, 8);
        trader = api.login(api.registerVerifiedClient("performances", displayName), ApiClient.STRONG_PASSWORD)
                .accessToken();
        model.reset();
        MarketQuotes.publish(quotes, "AAPL", "100");
        String portfolioId = api.body(api.post(
                        PATH_PORTFOLIOS,
                        Map.of("name", "Performances", "referenceCurrency", "USD", "initialCapital", "10000"),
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
                                "quantity", "10",
                                "timeInForce", "GTC"),
                        trader,
                        "Idempotency-Key",
                        UUID.randomUUID().toString()))
                .hasStatus(201);
        riskThread.discardPending();
    }

    private static final String PATH_PORTFOLIOS = "/api/v1/portfolios";

    @AfterEach
    void restoreThePrice() {
        MarketQuotes.publish(quotes, "AAPL", "100");
    }

    private JsonNode list(String parameters) {
        return api.body(api.get(PATH + "?" + parameters, adminToken));
    }

    @Test
    void theReturnOfAClientFollowsThePriceOfTheMoment() {
        MarketQuotes.publish(quotes, "AAPL", "150");

        JsonNode page = list("query=" + displayName);
        JsonNode client = page.get("items").get(0);

        assertThat(page.get("totalCount").asLong()).isEqualTo(1);
        assertThat(client.get("displayName").asString()).isEqualTo(displayName);
        assertThat(client.get("isDemo").asBoolean()).isFalse();
        assertThat(client.get("portfolioCount").asInt()).isEqualTo(1);
        // 9 000 USD de liquidités + 10 × 150 USD
        assertThat(client.get("totalValueUsd").asString()).isEqualTo("10500.00");
        assertThat(client.get("capitalUsd").asString()).isEqualTo("10000.00");
        assertThat(client.get("profitUsd").asString()).isEqualTo("500.00");
        assertThat(client.get("returnRatio").asString()).isEqualTo("0.0500");
        assertThat(client.get("recentOrders").asLong()).isEqualTo(1);
        assertThat(client.get("lastActivityAt").isNull()).isFalse();
        assertThat(page.get("overview").get("clients").asLong()).isEqualTo(1);
        assertThat(page.get("overview").get("inProfit").asLong()).isEqualTo(1);

        // Le détail montre chaque portefeuille, dans sa devise
        JsonNode detail = api.body(api.get(PATH + "/" + client.get("clientId").asString(), adminToken));
        JsonNode portfolio = detail.get("portfolios").get(0);
        assertThat(portfolio.get("name").asString()).isEqualTo("Performances");
        assertThat(portfolio.get("currency").asString()).isEqualTo("USD");
        assertThat(portfolio.get("returnRatio").asString()).isEqualTo("0.0500");
        assertThat(portfolio.get("openPositionCount").asInt()).isEqualTo(1);
    }

    @Test
    void aRealClientIsNotAmongTheDemonstrationClients() {
        assertThat(list("population=REAL&query=" + displayName)
                        .get("totalCount")
                        .asLong())
                .isEqualTo(1);
        assertThat(list("population=DEMO&query=" + displayName)
                        .get("totalCount")
                        .asLong())
                .isZero();
    }

    @Test
    void onlyThoseWhoReadTheStatisticsSeeTheClients() {
        assertThat(api.get(PATH, trader)).hasStatus(403);
        assertThat(api.get(PATH, adminToken)).hasStatusOk();
    }

    @Test
    void anUnknownClientIsNotFound() {
        assertThat(api.get(PATH + "/" + UUID.randomUUID(), adminToken))
                .hasStatus(404)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("CLIENT_NOT_FOUND");
    }
}
