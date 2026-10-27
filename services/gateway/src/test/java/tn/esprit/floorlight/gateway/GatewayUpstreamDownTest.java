package tn.esprit.floorlight.gateway;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import tn.esprit.floorlight.gateway.support.FakeIdentityProvider;
import tn.esprit.floorlight.gateway.web.CorrelationIds;

/**
 * Tout ce dont dépend le gateway est arrêté : services, Redis et clés publiques de core-api.
 *
 * <p>Reproduit le constat du 26/10/2026 : un service arrêté donnait « 500 Internal Server Error »,
 * alors que l'erreur ne vient pas du gateway. Attendu : 503 et un message compréhensible. Vérifie
 * aussi que le gateway démarre sans core-api (clés lues au premier jeton) et que Redis arrêté ne
 * bloque pas les requêtes (le rate limiting les laisse passer).
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewayUpstreamDownTest {

    /** Port 1 : rien n'y écoute, la connexion est refusée tout de suite. */
    private static final String CLOSED_PORT_URL = "http://127.0.0.1:1";

    /** Nom de machine qui n'existe pas : comme un conteneur arrêté sur le réseau Docker. */
    private static final String UNKNOWN_HOST_URL = "http://service-arrete.invalid:8000";

    private static final String UPSTREAM_UNAVAILABLE_MESSAGE =
            "Le service demandé est momentanément indisponible. Réessayez dans un instant.";

    @LocalServerPort
    private int port;

    @DynamicPropertySource
    static void pointEverythingToUnavailableServices(DynamicPropertyRegistry registry) {
        registry.add("AI_SERVICE_URL", () -> CLOSED_PORT_URL);
        registry.add("RISK_LAB_URL", () -> UNKNOWN_HOST_URL);
        registry.add("JWKS_URI", () -> CLOSED_PORT_URL + FakeIdentityProvider.JWKS_PATH);
        registry.add("REDIS_HOST", () -> "127.0.0.1");
        registry.add("REDIS_PORT", () -> 1);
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
                .contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .expectHeader()
                .exists(CorrelationIds.HEADER)
                .expectBody()
                .jsonPath("$.status")
                .isEqualTo(503)
                .jsonPath("$.instance")
                .isEqualTo("/api/v1/ai/health")
                .jsonPath("$.title")
                .isEqualTo("Service indisponible")
                .jsonPath("$.code")
                .isEqualTo("SERVICE_UNAVAILABLE")
                .jsonPath("$.detail")
                .isEqualTo(UPSTREAM_UNAVAILABLE_MESSAGE);
    }

    @Test
    void unknownServiceHostAnswers503() {
        client().get().uri("/api/v1/risk-lab/health").exchange().expectStatus().isEqualTo(503);
    }

    /** Sans Redis, le rate limiting laisse passer : la requête va jusqu'au service (ici arrêté). */
    @Test
    void requestsStillGoThroughWhenRedisIsDown() {
        client().get()
                .uri("/api/v1/ai/health")
                .exchange()
                .expectStatus()
                .isEqualTo(503)
                .expectBody()
                .jsonPath("$.detail")
                .isEqualTo(UPSTREAM_UNAVAILABLE_MESSAGE);
    }

    @Test
    void tokenThatCannotBeCheckedBecauseCoreApiIsDownAnswers503() {
        String token = FakeIdentityProvider.signWith(
                FakeIdentityProvider.newSigningKey(),
                FakeIdentityProvider.validClaims(UUID.randomUUID().toString()).build());

        client().get()
                .uri("/api/v1/orders")
                .headers(headers -> headers.setBearerAuth(token))
                .exchange()
                .expectStatus()
                .isEqualTo(503)
                .expectHeader()
                .contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON)
                .expectHeader()
                .exists(CorrelationIds.HEADER)
                .expectBody()
                .jsonPath("$.status")
                .isEqualTo(503)
                .jsonPath("$.title")
                .isEqualTo("Authentification indisponible")
                .jsonPath("$.code")
                .isEqualTo("AUTHENTICATION_UNAVAILABLE");
    }
}
