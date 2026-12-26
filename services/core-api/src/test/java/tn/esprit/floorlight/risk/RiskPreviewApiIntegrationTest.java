package tn.esprit.floorlight.risk;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Démonstration publique du feu de risque (page d'accueil, ADR-015 D3) : sans jeton, une action de
 * démonstration dans un portefeuille virtuel de 100 000 USD, le même feu que l'application.
 */
@IntegrationTest
class RiskPreviewApiIntegrationTest {

    private static final String ROUTE = "/api/v1/public/risk-preview";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private ApiClient api;

    @BeforeEach
    void client() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
    }

    @Test
    void aVisitorWithoutAccountSeesTheLightAndTheVarOfAPosition() {
        MvcTestResult result = api.post(ROUTE, Map.of("quantity", "500", "price", "100", "annualVolatility", "0.20"));

        assertThat(result).hasStatusOk();
        JsonNode body = api.body(result);
        // 500 × 100 = 50 000 USD, la moitié du capital virtuel : au-delà de l'avertissement à 40 %
        assertThat(body.get("positionValue").asString()).isEqualTo("50000.00");
        assertThat(body.get("light").asString()).isEqualTo("ORANGE");
        assertThat(body.get("score").asInt()).isEqualTo(80);
        // 1,644854 × 0,20 / √252 × 50 000 = 1 036,16 USD
        assertThat(body.get("valueAtRisk").asString()).isEqualTo("1036.16");
        assertThat(body.get("capital").asString()).isEqualTo("100000");
        assertThat(body.get("reasons")).isNotEmpty();
        assertThat(body.get("positionBlockingThreshold").asString()).isEqualTo("0.60");
    }

    @Test
    void aPositionAboveTheVirtualCapitalOrAnAbsurdVolatilityIsRefused() {
        MvcTestResult tooBig = api.post(ROUTE, Map.of("quantity", "2000", "price", "100", "annualVolatility", "0.20"));
        MvcTestResult absurd = api.post(ROUTE, Map.of("quantity", "10", "price", "100", "annualVolatility", "3"));

        assertThat(tooBig).hasStatus(400);
        assertThat(api.body(tooBig).get("code").asString()).isEqualTo("POSITION_EXCEEDS_CAPITAL");
        assertThat(absurd).hasStatus(400);
    }
}
