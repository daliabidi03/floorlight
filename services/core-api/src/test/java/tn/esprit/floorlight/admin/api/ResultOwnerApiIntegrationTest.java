package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Le pseudonyme de l'auteur d'un résultat (ADM-08), et le refus sans la permission. */
@IntegrationTest
class ResultOwnerApiIntegrationTest {

    private static final String PATH = "/api/v1/admin/result-owners";
    private static final String ACCOUNT_PATH = "/api/v1/me";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    private ApiClient api;
    private String adminToken;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    @Test
    void givesThePseudonymOfEachKnownAuthorAndIgnoresTheOthers() {
        String adminId = api.body(api.get(ACCOUNT_PATH, adminToken)).get("id").asString();

        JsonNode owners = api.body(
                api.post(PATH, Map.of("ids", List.of(adminId, UUID.randomUUID().toString())), adminToken));

        assertThat(owners).hasSize(1);
        assertThat(owners.get(0).get("id").asString()).isEqualTo(adminId);
        assertThat(owners.get(0).get("displayName").asString()).isNotBlank();
    }

    @Test
    void isRefusedWithoutThePermission() {
        String traderToken = api.login("trader@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();

        assertThat(api.post(PATH, Map.of("ids", List.of()), traderToken)).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void isRefusedWithoutAToken() {
        assertThat(api.post(PATH, Map.of("ids", List.of()))).hasStatus(HttpStatus.UNAUTHORIZED);
    }
}
