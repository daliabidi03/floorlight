package tn.esprit.floorlight.portfolio;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Composition d'un portefeuille pour ai-service : jeton de service et bon propriétaire (IA-PRD-02). */
@IntegrationTest
class InternalHoldingsIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;
    private String ownerId;
    private String portfolioId;

    @BeforeEach
    void openAPortfolio() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        String trader = api.login(api.registerVerifiedClient("compo", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        ownerId = api.body(api.get("/api/v1/me", trader)).get("id").asString();
        MvcTestResult opened = api.post(
                "/api/v1/portfolios",
                Map.of("name", "Compo", "referenceCurrency", "USD", "initialCapital", "1000"),
                trader);
        assertThat(opened).hasStatus(201);
        portfolioId = api.body(opened).get("id").asString();
    }

    private MvcTestResult read(String owner, String token) {
        var request = mockMvc.get().uri("/internal/v1/portfolios/" + portfolioId + "/holdings?ownerId=" + owner);
        return token == null
                ? request.exchange()
                : request.header("X-Internal-Token", token).exchange();
    }

    @Test
    void aServiceReadsTheCompositionForItsOwner() {
        MvcTestResult result = read(ownerId, TestKeys.INTERNAL_API_TOKEN);

        assertThat(result).hasStatus(200);
        JsonNode body = api.body(result);
        assertThat(body.get("referenceCurrency").asString()).isEqualTo("USD");
        assertThat(body.get("cash").decimalValue()).isEqualByComparingTo("1000");
        assertThat(body.get("holdings")).isEmpty();
        assertThat(body.get("isValuationComplete").asBoolean()).isTrue();
    }

    @Test
    void anotherOwnerFindsNothing() {
        assertThat(read(UUID.randomUUID().toString(), TestKeys.INTERNAL_API_TOKEN))
                .hasStatus(404);
    }

    @Test
    void withoutTheServiceTokenNothingIsRead() {
        assertThat(read(ownerId, null)).hasStatus(401);
        assertThat(read(ownerId, "un-autre-jeton")).hasStatus(401);
    }
}
