package tn.esprit.floorlight.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalManagementPort;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.cloud.gateway.route.RouteDefinition;
import org.springframework.cloud.gateway.route.RouteDefinitionLocator;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import tn.esprit.floorlight.gateway.support.FakeIdentityProvider;
import tn.esprit.floorlight.gateway.support.FakeServices;
import tn.esprit.floorlight.gateway.support.RedisTestContainer;
import tn.esprit.floorlight.gateway.web.ClientAddresses;
import tn.esprit.floorlight.gateway.web.CorrelationIds;

/**
 * Le gateway démarré pour de vrai devant quatre faux services : chacun répond par son nom, le chemin
 * reçu et le correlation-id reçu. Les routes protégées reçoivent un jeton valide.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewayRoutingTest {

    private static final String ALLOWED_ORIGIN = "http://localhost:5173";

    private static final FakeServices SERVICES = FakeServices.start();
    private static final FakeIdentityProvider IDENTITY_PROVIDER = FakeIdentityProvider.start();

    @LocalServerPort
    private int port;

    @LocalManagementPort
    private int managementPort;

    @Autowired
    private RouteDefinitionLocator routeDefinitionLocator;

    @DynamicPropertySource
    static void pointTheGatewayToTheFakeServices(DynamicPropertyRegistry registry) {
        SERVICES.registerRoutes(registry);
        IDENTITY_PROVIDER.registerJwksUri(registry);
        RedisTestContainer.registerConnection(registry);
        registry.add("CORS_ALLOWED_ORIGINS", () -> ALLOWED_ORIGIN);
    }

    @AfterAll
    static void stopTheFakeServices() {
        SERVICES.stop();
        IDENTITY_PROVIDER.stop();
    }

    private WebTestClient client() {
        return WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }

    private static String bearerToken() {
        return "Bearer " + IDENTITY_PROVIDER.accessToken(UUID.randomUUID().toString());
    }

    @ParameterizedTest
    @CsvSource({
        "/api/v1/market/health, market-engine",
        "/api/v1/ai/predictions, ai-service",
        "/api/v1/risk-lab/stress-tests, risk-lab",
        "/api/v1/orders, core-api",
        "/api/v1/auth/login, core-api",
        "/api/v1/health, core-api"
    })
    void eachPrefixGoesToItsServiceWithoutLosingThePrefix(String path, String expectedService) {
        client().get()
                .uri(path)
                .header(HttpHeaders.AUTHORIZATION, bearerToken())
                .exchange()
                .expectStatus()
                .isOk()
                .expectBody()
                .jsonPath("$.service")
                .isEqualTo(expectedService)
                .jsonPath("$.path")
                .isEqualTo(path);
    }

    @Test
    void everyRouteIsCoveredByTheSecurityRules() {
        List<String> routedPaths = routeDefinitionLocator
                .getRouteDefinitions()
                .flatMapIterable(RouteDefinition::getPredicates)
                .filter(predicate -> predicate.getName().equals("Path"))
                .flatMapIterable(predicate -> predicate.getArgs().values())
                .collectList()
                .block();

        // Une route hors de /api/v1 ou /ws serait publique sans qu'on l'ait décidé (SecurityConfiguration).
        assertThat(routedPaths).isNotEmpty().allMatch(path -> path.startsWith("/api/v1/") || path.startsWith("/ws/"));
    }

    @Test
    void internalRoutesAreNeverExposed() {
        SERVICES.forgetReceivedPaths();

        client().post()
                .uri("/internal/v1/executions/simulate")
                .header(HttpHeaders.AUTHORIZATION, bearerToken())
                .exchange()
                .expectStatus()
                .isNotFound();

        assertThat(SERVICES.receivedPaths()).noneMatch(path -> path.startsWith("/internal"));
    }

    @Test
    void actuatorIsNotReachableOnThePublicPort() {
        client().get().uri("/actuator/health").exchange().expectStatus().isNotFound();
    }

    @Test
    void healthCheckOfTheContainerNeedsNoToken() {
        WebTestClient.bindToServer()
                .baseUrl("http://localhost:" + managementPort)
                .build()
                .get()
                .uri("/actuator/health")
                .exchange()
                .expectStatus()
                .isOk();
    }

    @Test
    void createsACorrelationIdAndSendsTheSameToTheServiceAndTheBrowser() {
        var result = client().get()
                .uri("/api/v1/health")
                .exchange()
                .expectStatus()
                .isOk()
                .expectBody(new ParameterizedTypeReference<Map<String, Object>>() {})
                .returnResult();

        String returnedToBrowser = result.getResponseHeaders().getFirst(CorrelationIds.HEADER);
        assertThat(UUID.fromString(returnedToBrowser)).isNotNull();
        assertThat(result.getResponseBody()).containsEntry("correlationId", returnedToBrowser);
        assertThat(result.getResponseHeaders().get(CorrelationIds.HEADER)).hasSize(1);
    }

    /**
     * L'adresse du client transmise aux services est celle qu'a vue le Nginx (dernière valeur de
     * X-Forwarded-For) ; ni le début de l'en-tête ni un en-tête d'adresse écrit par le client ne
     * passent (alerte de nouvelle connexion, ADR-051 D8).
     */
    @Test
    void sendsTheServicesTheClientAddressSeenByNginxOnly() {
        client().post()
                .uri("/api/v1/auth/login")
                .header("X-Forwarded-For", "198.51.100.66, 203.0.113.50")
                .header(ClientAddresses.HEADER, "198.51.100.66")
                .exchange()
                .expectBody()
                .jsonPath("$.clientAddress")
                .isEqualTo("203.0.113.50");
    }

    @Test
    void keepsASafeCorrelationIdSentByTheBrowser() {
        client().get()
                .uri("/api/v1/health")
                .header(CorrelationIds.HEADER, "web-123")
                .exchange()
                .expectHeader()
                .valueEquals(CorrelationIds.HEADER, "web-123")
                .expectBody()
                .jsonPath("$.correlationId")
                .isEqualTo("web-123");
    }

    @Test
    void replacesAnUnsafeCorrelationId() {
        client().get()
                .uri("/api/v1/health")
                .header(CorrelationIds.HEADER, "pas sûr")
                .exchange()
                .expectHeader()
                .value(
                        CorrelationIds.HEADER,
                        value -> assertThat(UUID.fromString(value)).isNotNull());
    }

    @Test
    void unroutedRequestsAlsoCarryACorrelationId() {
        client().get()
                .uri("/nowhere")
                .exchange()
                .expectStatus()
                .isNotFound()
                .expectHeader()
                .exists(CorrelationIds.HEADER);
    }

    @Test
    void acceptsCrossOriginRequestsFromTheWebApplication() {
        client().method(HttpMethod.OPTIONS)
                .uri("/api/v1/health")
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus()
                .isOk()
                .expectHeader()
                .valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED_ORIGIN);
    }

    @Test
    void refusesCrossOriginRequestsFromAnyOtherSite() {
        client().method(HttpMethod.OPTIONS)
                .uri("/api/v1/health")
                .header(HttpHeaders.ORIGIN, "https://site-malveillant.example")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus()
                .isForbidden();
    }

    /** CORS est appliqué par Spring Security puis par le routage du gateway : une seule réponse. */
    @Test
    void allowsTheWebApplicationOriginOnceOnRoutedResponses() {
        client().get()
                .uri("/api/v1/health")
                .header(HttpHeaders.ORIGIN, ALLOWED_ORIGIN)
                .exchange()
                .expectStatus()
                .isOk()
                .expectHeader()
                .values(
                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                        values -> assertThat(values).containsExactly(ALLOWED_ORIGIN));
    }

    /** Le faux core-api met déjà ses en-têtes de sécurité, le faux market-engine non. */
    @ParameterizedTest
    @CsvSource({"/api/v1/health", "/api/v1/market/health"})
    void addsSecurityHeadersExactlyOnceToEveryRoutedResponse(String path) {
        client().get()
                .uri(path)
                .exchange()
                .expectHeader()
                .values("X-Content-Type-Options", values -> assertThat(values).containsExactly("nosniff"))
                .expectHeader()
                .values("X-Frame-Options", values -> assertThat(values).containsExactly("DENY"))
                .expectHeader()
                .valueEquals("Referrer-Policy", "no-referrer");
    }
}
