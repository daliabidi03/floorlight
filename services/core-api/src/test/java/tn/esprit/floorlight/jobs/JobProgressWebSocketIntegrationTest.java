package tn.esprit.floorlight.jobs;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageHeaders;
import org.springframework.messaging.converter.AbstractMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import tn.esprit.floorlight.TestcontainersConfiguration;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccountType;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Progression d'un job (ADR-002 D8), de bout en bout : un vrai message sur Redis {@code jobs.events}, un vrai
 * client STOMP abonné à {@code /user/queue/jobs}. Seul le propriétaire du job le reçoit.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class JobProgressWebSocketIntegrationTest {

    private static final String ALLOWED_ORIGIN = "https://localhost:5443";
    private static final Duration WAIT = Duration.ofSeconds(5);
    private static final String EVENT = """
            {"service": "market-engine", "jobId": "%s", "ownerId": "%s", "kind": "backtest",
             "status": "RUNNING", "progress": %d, "message": "Stratégie 2 sur 4", "resultId": null}
            """;

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private StringRedisTemplate redis;

    @Autowired
    private AccessTokenIssuer tokens;

    private WebSocketStompClient client;

    @BeforeEach
    void createClient() {
        client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new TextFrameConverter());
    }

    @AfterEach
    void stopClient() {
        client.stop();
    }

    @Test
    void theOwnerFollowsTheProgressOfHisJobAndNobodyElseSeesIt() throws Exception {
        UUID owner = UUID.randomUUID();
        UUID job = UUID.randomUUID();
        List<String> ownerFrames = subscribedAs(owner);
        List<String> strangerFrames = subscribedAs(UUID.randomUUID());

        // Jusqu'à ce que l'abonnement soit enregistré, un message publié peut se perdre : on republie.
        await().atMost(WAIT).pollInterval(Duration.ofMillis(200)).until(() -> {
            redis.convertAndSend("jobs.events", EVENT.formatted(job, owner, 40));
            return !ownerFrames.isEmpty();
        });

        JsonNode pushed = jsonMapper.readTree(ownerFrames.getFirst());
        assertThat(pushed.get("jobId").asString()).isEqualTo(job.toString());
        assertThat(pushed.get("service").asString()).isEqualTo("market-engine");
        assertThat(pushed.get("status").asString()).isEqualTo("RUNNING");
        assertThat(pushed.get("progress").asInt()).isEqualTo(40);
        assertThat(pushed.get("message").asString()).isEqualTo("Stratégie 2 sur 4");
        assertThat(pushed.has("ownerId")).isFalse();
        assertThat(strangerFrames).isEmpty();
    }

    @Test
    void anUnreadableMessageDoesNotStopTheRelay() throws Exception {
        UUID owner = UUID.randomUUID();
        List<String> frames = subscribedAs(owner);

        await().atMost(WAIT).pollInterval(Duration.ofMillis(200)).until(() -> {
            redis.convertAndSend("jobs.events", "pas du json");
            redis.convertAndSend("jobs.events", EVENT.formatted(UUID.randomUUID(), owner, 70));
            return !frames.isEmpty();
        });

        assertThat(jsonMapper.readTree(frames.getFirst()).get("progress").asInt())
                .isEqualTo(70);
    }

    private List<String> subscribedAs(UUID user) throws Exception {
        String token = tokens.issue(user, Set.of("TRADER"), Set.of("strategy:run"), AccountType.CLIENT)
                .value();
        WebSocketHttpHeaders handshake = new WebSocketHttpHeaders();
        handshake.add(HttpHeaders.ORIGIN, ALLOWED_ORIGIN);
        StompHeaders connect = new StompHeaders();
        connect.add(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        StompSession session = client.connectAsync(
                        "ws://localhost:" + port + "/ws", handshake, connect, new StompSessionHandlerAdapter() {})
                .get(WAIT.toSeconds(), TimeUnit.SECONDS);
        List<String> frames = new CopyOnWriteArrayList<>();
        session.subscribe("/user/queue/jobs", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return String.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                frames.add((String) payload);
            }
        });
        return frames;
    }

    /** Lit chaque trame en texte brut (JSON). */
    static final class TextFrameConverter extends AbstractMessageConverter {

        TextFrameConverter() {
            super(List.of(MimeTypeUtils.APPLICATION_JSON, MimeTypeUtils.TEXT_PLAIN));
        }

        @Override
        protected boolean supports(Class<?> type) {
            return String.class.equals(type);
        }

        @Override
        protected Object convertFromInternal(Message<?> message, Class<?> targetClass, Object conversionHint) {
            return new String((byte[]) message.getPayload(), StandardCharsets.UTF_8);
        }

        @Override
        protected Object convertToInternal(Object payload, MessageHeaders headers, Object conversionHint) {
            return ((String) payload).getBytes(StandardCharsets.UTF_8);
        }
    }
}
