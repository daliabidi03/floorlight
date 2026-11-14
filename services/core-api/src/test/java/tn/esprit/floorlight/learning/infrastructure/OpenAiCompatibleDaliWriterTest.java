package tn.esprit.floorlight.learning.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliPrompt;

/**
 * Le modèle de rédaction par l'API « chat completions » (Groq, Ollama), joué par un petit serveur
 * local : la clé part dans l'en-tête, la réponse est lue, une panne laisse le moteur seul (ADR-074).
 */
class OpenAiCompatibleDaliWriterTest {

    private static final DaliPrompt.Request REQUEST = new DaliPrompt.Request("règles", "QUESTION");
    private static final Duration TIMEOUT = Duration.ofSeconds(2);
    private static final String MISSING_MODEL = "llama-retire";
    private static final String MISSING_ANSWER =
            "{\"error\":{\"message\":\"The model does not exist or you do not have access to it.\"}}";

    private HttpServer server;
    private final AtomicReference<String> authorization = new AtomicReference<>();
    private final AtomicReference<String> sentBody = new AtomicReference<>();
    private int status = 200;
    private String answer = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"Short answer.\"}}]}";

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1/chat/completions", exchange -> {
            authorization.set(exchange.getRequestHeaders().getFirst("Authorization"));
            sentBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            // Comme Groq : un modèle absent du compte répond 404
            boolean isMissingModel = sentBody.get().contains("\"model\":\"" + MISSING_MODEL + "\"");
            byte[] body = (isMissingModel ? MISSING_ANSWER : answer).getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(isMissingModel ? 404 : status, body.length);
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

    private OpenAiCompatibleDaliWriter writer(String key) {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        return new OpenAiCompatibleDaliWriter(baseUrl, "llama-3.3-70b-versatile", key, TIMEOUT);
    }

    @Test
    void theModelAnswerIsReadAndTheKeyIsSentAsABearerToken() {
        assertThat(writer("cle-de-test").write(REQUEST)).contains("Short answer.");
        assertThat(authorization.get()).isEqualTo("Bearer cle-de-test");
        assertThat(sentBody.get())
                .contains("\"model\":\"llama-3.3-70b-versatile\"")
                .contains("\"max_tokens\":600")
                .contains("\"role\":\"system\"")
                // Une simple reformulation ne demande pas le mode JSON
                .doesNotContain("response_format");
    }

    @Test
    void aJsonRequestAsksForTheJsonModeAndItsOwnRoomForTheAnswer() {
        writer("cle-de-test").write(new DaliPrompt.Request("Règles", "Question", true, 900));

        assertThat(sentBody.get())
                .contains("\"response_format\":{\"type\":\"json_object\"}")
                .contains("\"max_tokens\":900");
    }

    @Test
    void aLocalModelNeedsNoKey() {
        assertThat(writer("").write(REQUEST)).contains("Short answer.");
        assertThat(authorization.get()).isNull();
    }

    @Test
    void aQuotaReachedOrAFailureLeavesTheSiteEngineAlone() {
        status = 429;
        answer = "{\"error\":{\"message\":\"rate limit\"}}";

        assertThat(writer("cle-de-test").write(REQUEST)).isEmpty();
    }

    @Test
    void withoutAddressTheWriterIsOff() {
        OpenAiCompatibleDaliWriter off = new OpenAiCompatibleDaliWriter("", "", "", TIMEOUT);

        assertThat(off.isEnabled()).isFalse();
        assertThat(off.write(REQUEST)).isEmpty();
    }

    @Test
    void aModelMissingFromTheAccountGivesWayToTheNextOneInTheList() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer =
                new OpenAiCompatibleDaliWriter(baseUrl, MISSING_MODEL + ", qwen/qwen3.8-27b", "cle-de-test", TIMEOUT);

        assertThat(writer.write(REQUEST)).contains("Short answer.");
        assertThat(sentBody.get()).contains("\"model\":\"qwen/qwen3.8-27b\"");
    }

    @Test
    void whenEveryModelIsMissingTheSiteEngineAnswersAlone() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer =
                new OpenAiCompatibleDaliWriter(baseUrl, MISSING_MODEL, "cle-de-test", TIMEOUT);

        assertThat(writer.write(REQUEST)).isEmpty();
    }

    @Test
    void anEmptyAnswerIsNoAnswer() {
        answer = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"\"}}]}";

        assertThat(writer("cle-de-test").write(REQUEST)).isEmpty();
    }
}
