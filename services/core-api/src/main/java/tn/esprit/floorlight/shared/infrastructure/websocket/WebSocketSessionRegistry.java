package tn.esprit.floorlight.shared.infrastructure.websocket;

import jakarta.websocket.Session;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.apache.tomcat.websocket.Constants;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.adapter.NativeWebSocketSession;
import org.springframework.web.socket.handler.WebSocketHandlerDecorator;

/**
 * Connexions WebSocket ouvertes et date d'expiration de leur jeton d'accès (15 minutes). Une
 * connexion dont le jeton a expiré est fermée : l'interface se reconnecte avec un jeton renouvelé.
 * Sans cela, une connexion ouverte continuerait de recevoir des messages après la fin du jeton.
 */
@Component
public class WebSocketSessionRegistry {

    /** Raison de fermeture lue par l'interface. */
    static final CloseStatus TOKEN_EXPIRED = CloseStatus.POLICY_VIOLATION.withReason("Jeton expiré");

    private static final Logger LOGGER = LoggerFactory.getLogger(WebSocketSessionRegistry.class);
    private static final int MAX_CLOSE_REASON_BYTES = 123;

    /**
     * Délai laissé à Tomcat pour envoyer une trame de fermeture autre que 1000 (refus, jeton expiré).
     * Par défaut 50 ms : passé ce délai, Tomcat coupe la connexion sans trame et le navigateur reçoit
     * 1006, sans la raison du refus (constaté en CI, sur une machine chargée).
     */
    private static final long CLOSE_FRAME_SEND_TIMEOUT_MILLISECONDS = 5_000L;

    private final Map<String, WebSocketSession> sessions = new ConcurrentHashMap<>();
    private final Map<String, Instant> expirations = new ConcurrentHashMap<>();
    private final Clock clock;

    public WebSocketSessionRegistry(Clock clock) {
        this.clock = clock;
    }

    /** Enveloppe le gestionnaire WebSocket pour connaître chaque connexion ouverte. */
    WebSocketHandler decorate(WebSocketHandler handler) {
        return new WebSocketHandlerDecorator(handler) {
            @Override
            public void afterConnectionEstablished(WebSocketSession session) throws Exception {
                allowTimeToSendCloseFrame(session);
                sessions.put(session.getId(), session);
                super.afterConnectionEstablished(session);
            }

            @Override
            public void afterConnectionClosed(WebSocketSession session, CloseStatus closeStatus) throws Exception {
                sessions.remove(session.getId());
                expirations.remove(session.getId());
                super.afterConnectionClosed(session, closeStatus);
            }
        };
    }

    void registerExpiry(String sessionId, Instant expiresAt) {
        expirations.put(sessionId, expiresAt);
    }

    boolean isExpired(String sessionId) {
        Instant expiresAt = expirations.get(sessionId);
        return expiresAt == null || !clock.instant().isBefore(expiresAt);
    }

    /** Ferme les connexions dont le jeton a expiré (toutes les 15 secondes). */
    @Scheduled(fixedDelayString = "${floorlight.websocket.expiry-check-interval:15s}")
    public void closeExpiredSessions() {
        Instant now = clock.instant();
        expirations.forEach((sessionId, expiresAt) -> {
            if (!now.isBefore(expiresAt)) {
                close(sessionId);
            }
        });
    }

    private void close(String sessionId) {
        closeWithStatus(sessionId, TOKEN_EXPIRED);
    }

    /**
     * Ferme une connexion refusée, avec le code 1008 et la raison en français. La raison voyage dans
     * la trame de fermeture : elle arrive toujours, alors qu'une trame STOMP ERROR suivie d'une
     * fermeture peut se perdre si un autre envoi est en cours sur la connexion (constaté en CI).
     */
    void closeRefused(String sessionId, String reason) {
        closeWithStatus(sessionId, CloseStatus.POLICY_VIOLATION.withReason(fitToCloseFrame(reason)));
    }

    private void closeWithStatus(String sessionId, CloseStatus status) {
        expirations.remove(sessionId);
        WebSocketSession session = sessions.remove(sessionId);
        if (session == null || !session.isOpen()) {
            return;
        }
        try {
            session.close(status);
        } catch (IOException error) {
            LOGGER.atDebug().setCause(error).log("Fermeture d'une connexion déjà interrompue");
        }
    }

    private static void allowTimeToSendCloseFrame(WebSocketSession session) {
        if (session instanceof NativeWebSocketSession nativeSession) {
            Session tomcatSession = nativeSession.getNativeSession(Session.class);
            if (tomcatSession != null) {
                tomcatSession
                        .getUserProperties()
                        .put(
                                Constants.ABNORMAL_SESSION_CLOSE_SEND_TIMEOUT_PROPERTY,
                                CLOSE_FRAME_SEND_TIMEOUT_MILLISECONDS);
            }
        }
    }

    /** Une raison de fermeture tient en 123 octets au plus (RFC 6455, §5.5). */
    static String fitToCloseFrame(String reason) {
        String fitted = reason;
        while (fitted.getBytes(StandardCharsets.UTF_8).length > MAX_CLOSE_REASON_BYTES) {
            fitted = fitted.substring(0, fitted.length() - 1);
        }
        return fitted;
    }
}
