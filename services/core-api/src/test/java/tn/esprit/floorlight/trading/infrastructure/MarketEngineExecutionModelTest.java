package tn.esprit.floorlight.trading.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import tn.esprit.floorlight.shared.ReplayedInstant;
import tn.esprit.floorlight.trading.domain.ExecutionModel.ExecutionModelUnavailable;
import tn.esprit.floorlight.trading.domain.ExecutionQuery;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.SimulationOutcome;
import tn.esprit.floorlight.trading.domain.WaitReason;

/** Appel du modèle d'exécution chez un faux market-engine local (ADR-002 D7, CLAUDE.md §5). */
class MarketEngineExecutionModelTest {

    private static final ExecutionQuery BUY_400_APPLE = new ExecutionQuery(
            "AAPL",
            OrderSide.BUY,
            OrderType.MARKET,
            new BigDecimal("400"),
            null,
            null,
            false,
            new BigDecimal("250.00"));
    private static final String FILLED = """
            {"status": "FILLED", "waitReason": null, "isStopTriggered": false,
             "fill": {"quantity": "400", "price": "250.07", "notional": "100028.00000000",
                      "commission": "100.02800000", "spreadCost": "25.00000000", "impactCost": "3.00000000"},
             "modelVersion": "1.0.0", "parametersVersion": 2, "sessionClosesAt": "2026-10-27T20:00:00Z",
             "inputs": {"price": "250.00"}}
            """;
    private static final String WAITING = """
            {"status": "WAITING", "waitReason": "MARKET_CLOSED", "isStopTriggered": false, "fill": null,
             "modelVersion": "1.0.0", "parametersVersion": 2, "sessionClosesAt": "2026-10-28T06:30:00Z"}
            """;

    private final AtomicInteger calls = new AtomicInteger();
    private final AtomicReference<String> receivedBody = new AtomicReference<>();
    private HttpServer server;

    private MarketEngineExecutionModel modelAnswering(int status, String body) throws IOException {
        return modelAnswering(status, body, Optional::empty);
    }

    private MarketEngineExecutionModel modelAnswering(int status, String body, ReplayedInstant instant)
            throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext(MarketEngineExecutionModel.SIMULATE_PATH, exchange -> {
            calls.incrementAndGet();
            receivedBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, bytes.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(bytes);
            }
        });
        server.start();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(HttpClient.newHttpClient());
        factory.setReadTimeout(Duration.ofSeconds(1));
        RestClient client = RestClient.builder()
                .baseUrl("http://127.0.0.1:" + server.getAddress().getPort())
                .requestFactory(factory)
                .build();
        return new MarketEngineExecutionModel(client, instant);
    }

    @AfterEach
    void stopServer() {
        if (server != null) {
            server.stop(0);
        }
    }

    @Test
    void aFillIsReadWithItsCostsAndTheCloseOfTheSession() throws IOException {
        SimulationOutcome outcome = modelAnswering(200, FILLED).simulate(BUY_400_APPLE);

        assertThat(outcome.fill()).hasValueSatisfying(fill -> {
            assertThat(fill.price()).isEqualByComparingTo("250.07");
            assertThat(fill.commission()).isEqualByComparingTo("100.028");
        });
        assertThat(outcome.parametersVersion()).isEqualTo(2);
        assertThat(outcome.sessionClosesAt()).isEqualTo(Instant.parse("2026-10-27T20:00:00Z"));
        // Montants envoyés en texte décimal, jamais en nombre à virgule flottante ; noms du schéma
        // de market-engine (camelCase, « isStopTriggered »)
        assertThat(receivedBody.get())
                .isEqualTo("{\"symbol\":\"AAPL\",\"side\":\"BUY\",\"orderType\":\"MARKET\",\"quantity\":\"400\","
                        + "\"limitPrice\":null,\"stopPrice\":null,\"isStopTriggered\":false,\"price\":\"250.00\","
                        + "\"at\":null}");
    }

    @Test
    void aReplayedOrderIsSentWithItsPastInstant() throws IOException {
        // Rejeu des clients de démonstration (ADR-017) : market-engine juge l'ordre à cet instant
        Instant replayed = Instant.parse("2026-08-03T15:00:00Z");

        modelAnswering(200, FILLED, () -> Optional.of(replayed)).simulate(BUY_400_APPLE);

        assertThat(receivedBody.get()).endsWith("\"at\":\"2026-08-03T15:00:00Z\"}");
    }

    @Test
    void aWaitingOrderSaysWhy() throws IOException {
        SimulationOutcome outcome = modelAnswering(200, WAITING).simulate(BUY_400_APPLE);

        assertThat(outcome.fill()).isEmpty();
        assertThat(outcome.waitReason()).contains(WaitReason.MARKET_CLOSED);
    }

    @Test
    void aServerErrorMakesTheModelUnavailable() throws IOException {
        MarketEngineExecutionModel model = modelAnswering(503, "{}");

        assertThatThrownBy(() -> model.simulate(BUY_400_APPLE)).isInstanceOf(ExecutionModelUnavailable.class);
    }

    @Test
    void afterRepeatedFailuresTheCircuitOpensAndStopsCallingTheEngine() throws IOException {
        MarketEngineExecutionModel model = modelAnswering(500, "{}");
        for (int attempt = 0; attempt < 10; attempt++) {
            assertThatThrownBy(() -> model.simulate(BUY_400_APPLE)).isInstanceOf(ExecutionModelUnavailable.class);
        }

        int callsWhenOpen = calls.get();
        assertThatThrownBy(() -> model.simulate(BUY_400_APPLE)).isInstanceOf(ExecutionModelUnavailable.class);

        assertThat(callsWhenOpen).isLessThan(10);
        assertThat(calls.get()).isEqualTo(callsWhenOpen);
    }
}
