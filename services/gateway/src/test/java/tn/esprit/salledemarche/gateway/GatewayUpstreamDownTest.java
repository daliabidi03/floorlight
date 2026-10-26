package tn.esprit.salledemarche.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import tn.esprit.salledemarche.gateway.web.CorrelationIds;

/**
 * Reproduit le constat du 26/10/2026 : un service arrêté donnait « 500 Internal Server Error »,
 * alors que l'erreur ne vient pas du gateway. Attendu : 503 et un message compréhensible.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewayUpstreamDownTest {

    /** Port 1 : rien n'y écoute, la connexion est refusée tout de suite. */
    private static final String CLOSED_PORT_URL = "http://127.0.0.1:1";

    /** Nom de machine qui n'existe pas : comme un conteneur arrêté sur le réseau Docker. */
    private static final String UNKNOWN_HOST_URL = "http://service-arrete.invalid:8000";

    @LocalServerPort
    private int port;

    @DynamicPropertySource
    static void pointRoutesToUnavailableServices(DynamicPropertyRegistry registry) {
        registry.add("AI_SERVICE_URL", () -> CLOSED_PORT_URL);
        registry.add("RISK_LAB_URL", () -> UNKNOWN_HOST_URL);
    }

    private WebTestClient client() {
        return WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }

    @Test
    void refusedConnectionAnswers503WithAClearMessage() {
        client().get()
                .uri("/api/v1/ai/health")
                .exchange()
                .expectStatus()
                .isEqualTo(503)
                .expectHeader()
                .contentTypeCompatibleWith(MediaType.APPLICATION_JSON)
                .expectHeader()
                .exists(CorrelationIds.HEADER)
                .expectBody()
                .jsonPath("$.status")
                .isEqualTo(503)
                .jsonPath("$.path")
                .isEqualTo("/api/v1/ai/health")
                .jsonPath("$.message")
                .isEqualTo("Le service demandé est momentanément indisponible. Réessayez dans un instant.");
    }

    @Test
    void unknownServiceHostAnswers503() {
        client().get().uri("/api/v1/risk-lab/health").exchange().expectStatus().isEqualTo(503);
    }
}
