package tn.esprit.floorlight.learning.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import tn.esprit.floorlight.learning.domain.DaliPrompt;
import tn.esprit.floorlight.learning.domain.DaliWriter;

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

    /** Un modèle au bout de son quota quotidien, comme Groq : 429 et « Retry-After » en secondes. */
    private static final String EXHAUSTED_MODEL = "llama-epuise";

    private static final String REST_SECONDS = "120";

    private HttpServer server;
    private final List<String> askedModels = new CopyOnWriteArrayList<>();
    private final MutableClock clock = new MutableClock(Instant.parse("2026-11-14T21:00:00Z"));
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
            boolean isExhausted = sentBody.get().contains("\"model\":\"" + EXHAUSTED_MODEL + "\"");
            askedModels.add(isExhausted ? EXHAUSTED_MODEL : "autre");
            if (isExhausted) {
                exchange.getResponseHeaders().add("Retry-After", REST_SECONDS);
                exchange.sendResponseHeaders(429, -1);
                exchange.close();
                return;
            }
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
        return new OpenAiCompatibleDaliWriter(baseUrl, "llama-3.3-70b-versatile", key, TIMEOUT, "", clock);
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
        OpenAiCompatibleDaliWriter off = new OpenAiCompatibleDaliWriter("", "", "", TIMEOUT, "", clock);

        assertThat(off.isEnabled()).isFalse();
        assertThat(off.write(REQUEST)).isEmpty();
    }

    @Test
    void aModelMissingFromTheAccountGivesWayToTheNextOneInTheList() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer = new OpenAiCompatibleDaliWriter(
                baseUrl, MISSING_MODEL + ", qwen/qwen3.8-27b", "cle-de-test", TIMEOUT, "", clock);

        assertThat(writer.write(REQUEST)).contains("Short answer.");
        assertThat(sentBody.get()).contains("\"model\":\"qwen/qwen3.8-27b\"");
    }

    @Test
    void whenEveryModelIsMissingTheSiteEngineAnswersAlone() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer =
                new OpenAiCompatibleDaliWriter(baseUrl, MISSING_MODEL, "cle-de-test", TIMEOUT, "", clock);

        assertThat(writer.write(REQUEST)).isEmpty();
    }

    @Test
    void aModelAtTheEndOfItsQuotaIsNotCalledAgainBeforeTheAnnouncedTime() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer = new OpenAiCompatibleDaliWriter(
                baseUrl, EXHAUSTED_MODEL + ", qwen/qwen3.8-27b", "cle", TIMEOUT, "", clock);

        assertThat(writer.write(REQUEST)).contains("Short answer.");
        assertThat(writer.write(REQUEST)).contains("Short answer.");
        // Le modèle épuisé n'a été appelé qu'une fois : la seconde question va droit au suivant
        assertThat(askedModels).containsExactly(EXHAUSTED_MODEL, "autre", "autre");

        // 120 secondes plus tard, il est rappelé
        clock.advance(Duration.ofSeconds(121));
        writer.write(REQUEST);
        assertThat(askedModels).containsSubsequence(EXHAUSTED_MODEL, "autre", "autre", EXHAUSTED_MODEL);
    }

    @Test
    void theAdministrationSeesWhichModelRestsAndUntilWhenNeverTheKey() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer = new OpenAiCompatibleDaliWriter(
                baseUrl, EXHAUSTED_MODEL + ", qwen/qwen3.8-27b", "cle-secrete", TIMEOUT, "", clock);

        assertThat(writer.modelStates())
                .extracting(DaliWriter.ModelState::restingUntil)
                .containsOnlyNulls();
        writer.write(REQUEST);

        // Au repos 120 secondes après le 429 ; le suivant reste disponible (EXT-127)
        assertThat(writer.modelStates())
                .containsExactly(
                        new DaliWriter.ModelState(
                                EXHAUSTED_MODEL, clock.instant().plusSeconds(120)),
                        new DaliWriter.ModelState("qwen/qwen3.8-27b", null));
        assertThat(writer.modelStates().toString()).doesNotContain("cle-secrete");
        clock.advance(Duration.ofSeconds(121));
        assertThat(writer.modelStates().getFirst().restingUntil()).isNull();
        // Sans modèle configuré, rien à montrer
        assertThat(new OpenAiCompatibleDaliWriter(baseUrl, "", "", TIMEOUT, "", clock).modelStates())
                .isEmpty();
    }

    @Test
    void everyModelAtRestLeavesTheEngineWithoutAnyCall() {
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer =
                new OpenAiCompatibleDaliWriter(baseUrl, EXHAUSTED_MODEL, "cle", TIMEOUT, "", clock);

        assertThat(writer.write(REQUEST)).isEmpty();
        assertThat(writer.write(REQUEST)).isEmpty();

        assertThat(askedModels).containsExactly(EXHAUSTED_MODEL);
    }

    /** Une horloge qu'on avance à la main. */
    private static final class MutableClock extends Clock {
        private Instant now;

        MutableClock(Instant now) {
            this.now = now;
        }

        void advance(Duration duration) {
            now = now.plus(duration);
        }

        @Override
        public ZoneId getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    @Test
    void duringTheFinalMeasurementEachAnswerIsRecordedWithoutTheKeyNorThePrompt(@TempDir Path folder)
            throws IOException {
        Path file = folder.resolve("reponses.jsonl");
        String baseUrl = "http://127.0.0.1:" + server.getAddress().getPort() + "/v1";
        OpenAiCompatibleDaliWriter writer = new OpenAiCompatibleDaliWriter(
                baseUrl, "qwen/qwen3.8-27b", "cle-secrete", TIMEOUT, file.toString(), clock);
        DaliPrompt.Request request = new DaliPrompt.Request(
                "Règles", "Question : c quoi un ordre limite", true, 900, "answer", "c quoi un ordre limite");

        writer.write(request);

        List<String> lines = Files.readAllLines(file);
        assertThat(lines).hasSize(1);
        assertThat(lines.getFirst())
                .contains("\"stage\":\"answer\"")
                .contains("\"question\":\"c quoi un ordre limite\"")
                .contains("\"model\":\"qwen/qwen3.8-27b\"")
                .contains("\"answer\":\"Short answer.\"")
                .contains("\"promptSha256\":\"" + DaliModelRecording.fingerprintOf(request) + "\"")
                .doesNotContain("cle-secrete")
                .doesNotContain("Règles");
    }

    @Test
    void theFingerprintIsTheOneThePlayedModelComputes() {
        // Même valeur dans infra/ci/test_dali_played_model.py : le modèle joué retrouve chaque réponse
        assertThat(DaliModelRecording.fingerprintOf(new DaliPrompt.Request("Règles", "Question", true, 900)))
                .isEqualTo("edba15e8745c1b11b566b1aa7e09819e4e6cd882ac1cb886f95414742ee71553");
    }

    @Test
    void outsideTheMeasurementNothingIsRecorded(@TempDir Path folder) {
        writer("cle").write(REQUEST);

        assertThat(folder.toFile().list()).isEmpty();
        assertThat(DaliModelRecording.to("").isOn()).isFalse();
    }

    @Test
    void anEmptyAnswerIsNoAnswer() {
        answer = "{\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"\"}}]}";

        assertThat(writer("cle-de-test").write(REQUEST)).isEmpty();
    }
}
