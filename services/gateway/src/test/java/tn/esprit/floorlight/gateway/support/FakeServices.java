package tn.esprit.floorlight.gateway.support;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.http.HttpHeaders;
import org.springframework.test.context.DynamicPropertyRegistry;
import reactor.core.publisher.Mono;
import reactor.netty.DisposableServer;
import reactor.netty.http.server.HttpServer;
import reactor.netty.http.server.HttpServerRequest;
import reactor.netty.http.server.HttpServerResponse;
import tn.esprit.floorlight.gateway.web.ClientAddresses;
import tn.esprit.floorlight.gateway.web.CorrelationIds;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les quatre services derrière le gateway, remplacés par de petits serveurs locaux. Chacun répond
 * en JSON par son nom, le chemin reçu, le correlation-id et l'en-tête Authorization reçus, et note
 * chaque chemin reçu. Le faux core-api accepte aussi une connexion WebSocket sur /ws et ajoute ses
 * propres en-têtes de sécurité, comme le fera Spring Security dans le vrai core-api.
 */
public final class FakeServices {

    public static final String WEBSOCKET_GREETING = "connecté";

    /**
     * Adresse des faux services : 127.0.0.1 et non « localhost », que le résolveur DNS de Netty
     * résout parfois mal quand plusieurs requêtes partent en même temps (erreur intermittente
     * « DnsQueryContextMap already exists » vue en CI).
     */
    public static final String LOOPBACK = "127.0.0.1";

    private static final String CORE_API = "core-api";
    private static final JsonMapper JSON_MAPPER = JsonMapper.builder().build();

    private final List<String> receivedPaths = new CopyOnWriteArrayList<>();
    private final Map<String, DisposableServer> servers = Map.of(
            CORE_API,
            startService(CORE_API),
            "market-engine",
            startService("market-engine"),
            "ai-service",
            startService("ai-service"),
            "risk-lab",
            startService("risk-lab"));

    private FakeServices() {}

    public static FakeServices start() {
        return new FakeServices();
    }

    public void registerRoutes(DynamicPropertyRegistry registry) {
        registry.add("CORE_API_URL", () -> httpUrl(CORE_API));
        registry.add(
                "CORE_API_WS_URL",
                () -> "ws://" + LOOPBACK + ":" + servers.get(CORE_API).port());
        registry.add("MARKET_ENGINE_URL", () -> httpUrl("market-engine"));
        registry.add("AI_SERVICE_URL", () -> httpUrl("ai-service"));
        registry.add("RISK_LAB_URL", () -> httpUrl("risk-lab"));
    }

    /** Chemins (avec paramètres) reçus par l'ensemble des faux services, dans l'ordre d'arrivée. */
    public List<String> receivedPaths() {
        return List.copyOf(receivedPaths);
    }

    public void forgetReceivedPaths() {
        receivedPaths.clear();
    }

    public void stop() {
        servers.values().forEach(DisposableServer::disposeNow);
    }

    private String httpUrl(String serviceName) {
        return "http://" + LOOPBACK + ":" + servers.get(serviceName).port();
    }

    private DisposableServer startService(String serviceName) {
        return HttpServer.create()
                .host(LOOPBACK)
                .port(0)
                .route(routes -> {
                    if (CORE_API.equals(serviceName)) {
                        routes.ws("/ws", (inbound, outbound) -> outbound.sendString(Mono.just(WEBSOCKET_GREETING)));
                    }
                    routes.route(request -> true, (request, response) -> echo(serviceName, request, response));
                })
                .bindNow();
    }

    private Mono<Void> echo(String serviceName, HttpServerRequest request, HttpServerResponse response) {
        receivedPaths.add(request.uri());
        Map<String, String> body = new LinkedHashMap<>();
        body.put("service", serviceName);
        body.put("path", request.uri());
        body.put("correlationId", request.requestHeaders().get(CorrelationIds.HEADER));
        body.put("clientAddress", request.requestHeaders().get(ClientAddresses.HEADER));
        String authorization = request.requestHeaders().get(HttpHeaders.AUTHORIZATION);
        if (authorization != null) {
            body.put("authorization", authorization);
        }
        if (CORE_API.equals(serviceName)) {
            response.header("X-Frame-Options", "DENY").header("X-Content-Type-Options", "nosniff");
        }
        return response.header(HttpHeaders.CONTENT_TYPE, "application/json")
                .sendString(Mono.just(JSON_MAPPER.writeValueAsString(body)))
                .then();
    }
}
