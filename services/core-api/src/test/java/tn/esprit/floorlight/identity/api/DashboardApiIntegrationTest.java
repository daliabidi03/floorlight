package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Tableau de bord personnalisé (UI-02) : défaut du rôle, ordre enregistré, droits vérifiés. */
@IntegrationTest
class DashboardApiIntegrationTest {

    private static final String DASHBOARD = "/api/v1/me/dashboard";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccounts;

    private ApiClient api;
    private String trader;

    @BeforeEach
    void signInANewTrader() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        trader = api.login(api.registerVerifiedClient("tableau", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
    }

    private static List<String> codes(JsonNode widgets) {
        return widgets.valueStream()
                .map(widget -> widget.get("code").asString())
                .toList();
    }

    @Test
    void aNewTraderGetsTheDefaultOfTheRole() {
        JsonNode body = api.body(api.get(DASHBOARD, trader));

        assertThat(body.get("isDefault").asBoolean()).isTrue();
        assertThat(codes(body.get("widgets")))
                .containsExactly("PORTFOLIO_SUMMARY", "PERFORMANCE", "RISK_ALERTS", "RECENT_TRANSACTIONS", "NEWS");
        // La supervision des services n'est pas proposée à un trader
        assertThat(codes(body.get("available")))
                .doesNotContain("SERVICES_HEALTH")
                .contains("MACRO_INDICATORS");
        assertThat(body.get("widgets").get(1).get("label").asString()).isEqualTo("Performance");
    }

    @Test
    void theChosenWidgetsAndTheirOrderAreKeptUntilReset() {
        MvcTestResult saved =
                api.put(DASHBOARD, Map.of("widgets", List.of("NEWS", "PERFORMANCE", "MACRO_INDICATORS")), trader);

        assertThat(saved).hasStatusOk();
        JsonNode reread = api.body(api.get(DASHBOARD, trader));
        assertThat(reread.get("isDefault").asBoolean()).isFalse();
        assertThat(codes(reread.get("widgets"))).containsExactly("NEWS", "PERFORMANCE", "MACRO_INDICATORS");

        MvcTestResult reset = mockMvc.delete()
                .uri(DASHBOARD)
                .header("Authorization", "Bearer " + trader)
                .exchange();
        assertThat(reset).hasStatusOk();
        assertThat(api.body(api.get(DASHBOARD, trader)).get("isDefault").asBoolean())
                .isTrue();
    }

    @Test
    void anEmptyDashboardIsAllowed() {
        assertThat(api.put(DASHBOARD, Map.of("widgets", List.of()), trader)).hasStatusOk();

        assertThat(api.body(api.get(DASHBOARD, trader)).get("widgets")).isEmpty();
    }

    @Test
    void aWidgetBeyondTheRightsADuplicateOrAnUnknownCodeIsRefused() {
        MvcTestResult forbidden = api.put(DASHBOARD, Map.of("widgets", List.of("SERVICES_HEALTH")), trader);
        assertThat(forbidden).hasStatus(403);
        assertThat(api.body(forbidden).get("code").asString()).isEqualTo("WIDGET_NOT_ALLOWED");

        MvcTestResult twice = api.put(DASHBOARD, Map.of("widgets", List.of("NEWS", "NEWS")), trader);
        assertThat(twice).hasStatus(422);
        assertThat(api.body(twice).get("code").asString()).isEqualTo("DUPLICATE_WIDGET");

        assertThat(api.put(DASHBOARD, Map.of("widgets", List.of("PASSWORDS")), trader))
                .hasStatus(400);
    }

    @Test
    void theAdministratorStartsWithTheStateOfTheServices() {
        demoAccounts.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        String admin = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();

        JsonNode body = api.body(api.get(DASHBOARD, admin));

        assertThat(codes(body.get("widgets")).getFirst()).isEqualTo("SERVICES_HEALTH");
    }
}
