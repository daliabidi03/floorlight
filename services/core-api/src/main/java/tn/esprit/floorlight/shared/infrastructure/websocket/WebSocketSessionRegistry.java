package tn.esprit.floorlight.shared.infrastructure.websocket;

import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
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
        expirations.remove(sessionId);
        WebSocketSession session = sessions.remove(sessionId);
        if (session == null || !session.isOpen()) {
            return;
        }
        try {
            session.close(TOKEN_EXPIRED);
        } catch (IOException error) {
            LOGGER.atDebug().setCause(error).log("Fermeture d'une connexion expirée déjà interrompue");
        }
    }
}
