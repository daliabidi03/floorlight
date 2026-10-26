package tn.esprit.salledemarche.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;
import reactor.core.publisher.Mono;
import reactor.netty.DisposableServer;
import reactor.netty.http.server.HttpServer;
import tn.esprit.salledemarche.gateway.web.CorrelationIds;

/**
 * Le gateway démarré pour de vrai devant quatre faux services : chacun répond par son nom, le chemin
 * reçu et le correlation-id reçu.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class GatewayRoutingTest {

    private static final String ALLOWED_ORIGIN = "http://localhost:5173";

    private static final Map<String, DisposableServer> UPSTREAMS = Map.of(
            "core-api", startUpstream("core-api"),
            "market-engine", startUpstream("market-engine"),
            "ai-service", startUpstream("ai-service"),
            "risk-lab", startUpstream("risk-lab"));

    @LocalServerPort
    private int port;

    private static DisposableServer startUpstream(String serviceName) {
        return HttpServer.create()
                .port(0)
                .route(routes -> routes.route(
                        request -> true,
                        (request, response) -> response.header(HttpHeaders.CONTENT_TYPE, "application/json")
                                .sendString(Mono.just("{\"service\":\"%s\",\"path\":\"%s\",\"correlationId\":\"%s\"}"
                                        .formatted(
                                                serviceName,
                                                request.uri(),
                                                request.requestHeaders().get(CorrelationIds.HEADER))))))
                .bindNow();
    }

    @DynamicPropertySource
    static void pointRoutesToTheFakeServices(DynamicPropertyRegistry registry) {
        registry.add("CORE_API_URL", () -> url("core-api"));
        registry.add("MARKET_ENGINE_URL", () -> url("market-engine"));
        registry.add("AI_SERVICE_URL", () -> url("ai-service"));
        registry.add("RISK_LAB_URL", () -> url("risk-lab"));
        registry.add("CORS_ALLOWED_ORIGINS", () -> ALLOWED_ORIGIN);
    }

    private static String url(String serviceName) {
        return "http://localhost:" + UPSTREAMS.get(serviceName).port();
    }

    @AfterAll
    static void stopTheFakeServices() {
        UPSTREAMS.values().forEach(DisposableServer::disposeNow);
    }

    private WebTestClient client() {
        return WebTestClient.bindToServer().baseUrl("http://localhost:" + port).build();
    }

    @ParameterizedTest
    @CsvSource({
        "/api/v1/market/health, market-engine",
        "/api/v1/ai/predictions, ai-service",
        "/api/v1/risk-lab/stress-tests, risk-lab",
        "/api/v1/orders, core-api",
        "/api/v1/health, core-api"
    })
    void eachPrefixGoesToItsServiceWithoutLosingThePrefix(String path, String expectedService) {
        client().get()
                .uri(path)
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
    void internalRoutesAreNeverExposed() {
        client().post()
                .uri("/internal/v1/executions/simulate")
                .exchange()
                .expectStatus()
                .isNotFound();
    }

    @Test
    void actuatorIsNotReachableOnThePublicPort() {
        client().get().uri("/actuator/health").exchange().expectStatus().isNotFound();
    }

    @Test
    void createsACorrelationIdAndSendsTheSameToTheServiceAndTheBrowser() {
        var result = client().get()
                .uri("/api/v1/health")
                .exchange()
                .expectStatus()
                .isOk()
                .expectBody(Map.class)
                .returnResult();

        String returnedToBrowser = result.getResponseHeaders().getFirst(CorrelationIds.HEADER);
        assertThat(UUID.fromString(returnedToBrowser)).isNotNull();
        assertThat(result.getResponseBody()).containsEntry("correlationId", returnedToBrowser);
        assertThat(result.getResponseHeaders().get(CorrelationIds.HEADER)).hasSize(1);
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

    @Test
    void addsSecurityHeadersToEveryRoutedResponse() {
        client().get()
                .uri("/api/v1/health")
                .exchange()
                .expectHeader()
                .valueEquals("X-Content-Type-Options", "nosniff")
                .expectHeader()
                .valueEquals("X-Frame-Options", "DENY");
    }
}
