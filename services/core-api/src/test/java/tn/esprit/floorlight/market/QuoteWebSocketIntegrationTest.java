package tn.esprit.floorlight.market;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.awaitility.Awaitility.await;

import java.lang.reflect.Type;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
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
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.util.MimeTypeUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import tn.esprit.floorlight.TestcontainersConfiguration;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.shared.infrastructure.websocket.WebSocketSessionRegistry;
import tn.esprit.floorlight.support.TestClock;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * WebSocket STOMP sécurisé (SEC-06, ADR-002 D4), avec un vrai client sur un vrai port : jeton vérifié
 * sur CONNECT, chaque abonnement autorisé, aucun envoi, connexion fermée quand le jeton expire.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import(TestcontainersConfiguration.class)
class QuoteWebSocketIntegrationTest {

    private static final String ALLOWED_ORIGIN = "https://localhost:5443";
    private static final Duration WAIT = Duration.ofSeconds(5);
    private static final String KO_MESSAGE = """
            {"schemaVersion": 1, "symbol": "KO", "price": "91.21", "previousClose": "91.18",
             "open": "91.20", "high": "91.25", "low": "91.15", "volume": 1500, "sequence": %d,
             "generatedAt": "2026-10-27T14:00:00Z", "source": "SIMULATED"}
            """;

    private final AtomicLong sequence = new AtomicLong(1_000);
    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @LocalServerPort
    private int port;

    @Autowired
    private StringRedisTemplate redis;

    @Autowired
    private AccessTokenIssuer tokens;

    @Autowired
    private TestClock clock;

    @Autowired
    private WebSocketSessionRegistry sessions;

    private WebSocketStompClient client;

    @BeforeEach
    void createClient() {
        client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new TextFrameConverter());
    }

    @AfterEach
    void stopClient() {
        clock.reset();
        client.stop();
    }

    /** Lit chaque trame en texte brut, qu'elle soit en JSON (cotations) ou en texte (erreurs). */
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

    /** Ce que le serveur a envoyé à ce client : trames ERROR et coupure de connexion. */
    static final class RecordingHandler extends StompSessionHandlerAdapter {
        final List<String> errors = new CopyOnWriteArrayList<>();
        final AtomicBoolean isDisconnected = new AtomicBoolean();

        @Override
        public Type getPayloadType(StompHeaders headers) {
            return String.class;
        }

        @Override
        public void handleFrame(StompHeaders headers, Object payload) {
            errors.add(String.valueOf(headers.getFirst("message")));
        }

        @Override
        public void handleTransportError(StompSession session, Throwable exception) {
            isDisconnected.set(true);
        }
    }

    private String token(String... permissions) {
        return tokens.issue(UUID.randomUUID(), Set.of("TRADER"), Set.of(permissions), AccountType.CLIENT)
                .value();
    }

    private CompletableFuture<StompSession> connect(String token, String origin, RecordingHandler handler) {
        WebSocketHttpHeaders handshake = new WebSocketHttpHeaders();
        handshake.add(HttpHeaders.ORIGIN, origin);
        StompHeaders connect = new StompHeaders();
        if (token != null) {
            connect.add(HttpHeaders.AUTHORIZATION, "Bearer " + token);
        }
        return client.connectAsync("ws://localhost:" + port + "/ws", handshake, connect, handler);
    }

    private StompSession connected(String token, RecordingHandler handler) throws Exception {
        return connect(token, ALLOWED_ORIGIN, handler).get(WAIT.toSeconds(), TimeUnit.SECONDS);
    }

    private static StompFrameHandler collectInto(List<String> payloads) {
        return new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return String.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                payloads.add((String) payload);
            }
        };
    }

    @Test
    void aTraderReceivesTheQuotesOfTheSymbolHeSubscribedTo() throws Exception {
        String token = token("market:read");
        List<String> received = new CopyOnWriteArrayList<>();
        StompSession session = connected(token, new RecordingHandler());

        session.subscribe("/topic/quotes/KO", collectInto(received));
        // Jusqu'à ce que l'abonnement soit enregistré, chaque cotation publiée peut se perdre : on republie.
        await().atMost(WAIT).pollInterval(Duration.ofMillis(200)).until(() -> {
            redis.convertAndSend("market.ticks.KO", KO_MESSAGE.formatted(sequence.incrementAndGet()));
            return !received.isEmpty();
        });

        JsonNode pushed = jsonMapper.readTree(received.getFirst());
        assertThat(pushed.get("symbol").asString()).isEqualTo("KO");
        assertThat(pushed.get("price").asString()).isEqualTo("91.21");
        assertThat(pushed.get("source").asString()).isEqualTo("SIMULATED");
        // Même forme que l'API REST : l'interface utilise un seul type, généré depuis OpenAPI.
        String rest = RestClient.create("http://localhost:" + port)
                .get()
                .uri("/api/v1/quotes/KO")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                .retrieve()
                .body(String.class);
        assertThat(fieldNames(pushed)).isEqualTo(fieldNames(jsonMapper.readTree(rest)));
    }

    private static Set<String> fieldNames(JsonNode node) {
        return Set.copyOf(node.propertyNames());
    }

    @Test
    void aConnectionWithoutTokenIsRefused() {
        RecordingHandler handler = new RecordingHandler();

        assertThatThrownBy(() -> connect(null, ALLOWED_ORIGIN, handler).get(WAIT.toSeconds(), TimeUnit.SECONDS))
                .isInstanceOf(ExecutionException.class);
        assertThat(handler.errors).containsExactly("Jeton d'accès absent : reconnectez-vous.");
    }

    @Test
    void anExpiredTokenIsRefused() {
        clock.advance(Duration.ofMinutes(-20));
        String expired = token("market:read");
        clock.reset();
        RecordingHandler handler = new RecordingHandler();

        assertThatThrownBy(() -> connect(expired, ALLOWED_ORIGIN, handler).get(WAIT.toSeconds(), TimeUnit.SECONDS))
                .isInstanceOf(ExecutionException.class);
        assertThat(handler.errors).containsExactly("Jeton d'accès expiré ou invalide : reconnectez-vous.");
    }

    @Test
    void aForgedTokenIsRefused() {
        RecordingHandler handler = new RecordingHandler();

        assertThatThrownBy(() -> connect(token("market:read") + "x", ALLOWED_ORIGIN, handler)
                        .get(WAIT.toSeconds(), TimeUnit.SECONDS))
                .isInstanceOf(ExecutionException.class);
        assertThat(handler.errors).containsExactly("Jeton d'accès expiré ou invalide : reconnectez-vous.");
    }

    @Test
    void subscribingToQuotesRequiresTheMarketReadPermission() throws Exception {
        RecordingHandler handler = new RecordingHandler();
        StompSession session = connected(token("academy:learn"), handler);

        session.subscribe("/topic/quotes/KO", collectInto(new CopyOnWriteArrayList<>()));

        await().atMost(WAIT).until(() -> handler.isDisconnected.get());
        assertThat(handler.errors).containsExactly("Permission requise : market:read.");
    }

    @Test
    void anUnknownDestinationIsRefused() throws Exception {
        RecordingHandler handler = new RecordingHandler();
        StompSession session = connected(token("market:read"), handler);

        session.subscribe("/topic/admin", collectInto(new CopyOnWriteArrayList<>()));

        await().atMost(WAIT).until(() -> handler.isDisconnected.get());
        assertThat(handler.errors).containsExactly("Destination inconnue : /topic/admin.");
    }

    @Test
    void theBrowserCannotSendMessages() throws Exception {
        RecordingHandler handler = new RecordingHandler();
        StompSession session = connected(token("market:read"), handler);

        session.send("/app/orders", "{}");

        await().atMost(WAIT).until(() -> handler.isDisconnected.get());
        assertThat(handler.errors).containsExactly("Cette action n'est pas autorisée sur le WebSocket.");
        assertThat(StompCommand.SEND.isBodyAllowed()).isTrue();
    }

    @Test
    void aConnectionIsClosedWhenItsTokenExpires() throws Exception {
        RecordingHandler handler = new RecordingHandler();
        connected(token("market:read"), handler);

        clock.advance(Duration.ofMinutes(16));
        sessions.closeExpiredSessions();

        await().atMost(WAIT).until(() -> handler.isDisconnected.get());
    }

    @Test
    void aForeignOriginCannotOpenAWebSocket() {
        RecordingHandler handler = new RecordingHandler();

        assertThatThrownBy(() -> connect(token("market:read"), "https://evil.example", handler)
                        .get(WAIT.toSeconds(), TimeUnit.SECONDS))
                .isInstanceOf(ExecutionException.class);
        assertThat(handler.errors).isEmpty();
    }
}
