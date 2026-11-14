package tn.esprit.floorlight.learning.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Le client des vecteurs de sens d'ai-service (ADR-078 D2) : jeton de service, HTTP/1.1, panne sans effet. */
class AiServiceDaliEmbedderTest {

    private HttpServer server;
    private final AtomicReference<String> authorization = new AtomicReference<>();
    private final AtomicReference<String> upgrade = new AtomicReference<>();
    private final AtomicReference<String> sentBody = new AtomicReference<>();
    private int status = 200;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/internal/v1/embeddings", exchange -> {
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            upgrade.set(exchange.getRequestHeaders().getFirst("Upgrade"));
            sentBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] body = "{\"model\":\"e5\",\"revision\":\"r\",\"dimensions\":2,\"vectors\":[[0.6,0.8],[1.0,0.0]]}"
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(status, body.length);
            try (OutputStream output = exchange.getResponseBody()) {
                output.write(body);
            }
        });
        server.start();
    }

    @AfterEach
    void stopServer() {
        server.stop(0);
    }

    private AiServiceDaliEmbedder embedder() {
        return new AiServiceDaliEmbedder(
                "http://127.0.0.1:" + server.getAddress().getPort(),
                Duration.ofSeconds(2),
                Duration.ofSeconds(2),
                "jeton-de-service");
    }

    @Test
    void passagesAreSentWithTheServiceTokenInPlainHttp11() {
        List<float[]> vectors =
                embedder().passages(List.of("VaR. La perte.", "Spread.")).orElseThrow();

        assertThat(vectors).hasSize(2);
        assertThat(vectors.getFirst()).containsExactly(0.6f, 0.8f);
        assertThat(authorization.get()).isEqualTo("Bearer jeton-de-service");
        // Aucune tentative de passage en HTTP/2 : uvicorn la refuse par un 400
        assertThat(upgrade.get()).isNull();
        assertThat(sentBody.get()).contains("\"purpose\":\"passage\"");
    }

    @Test
    void aFailureOrAWrongCountGivesNothingAndDaliSearchesByWords() {
        assertThat(embedder().query("x")).isEmpty();
        status = 400;
        assertThat(embedder().passages(List.of("a", "b"))).isEmpty();
    }
}
