package tn.esprit.floorlight.shared.infrastructure.websocket;

import java.util.Collection;
import java.util.Set;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.shared.infrastructure.security.SecurityConfiguration;

/**
 * Contrôle de chaque trame STOMP envoyée par le navigateur (SEC-06, ADR-002 D4).
 *
 * <ul>
 *   <li>CONNECT : le jeton d'accès arrive dans l'en-tête {@code Authorization} de la trame (le
 *       navigateur ne peut pas en ajouter à la poignée de main, et un jeton dans l'URL finirait
 *       dans les logs) ; il est vérifié comme sur l'API REST ;
 *   <li>SUBSCRIBE : session valide, jeton non expiré, destination permise ({@link StompDestinationPolicy}) ;
 *   <li>SEND : refusé (l'interface ne fait que recevoir).
 * </ul>
 *
 * Tout refus ferme la connexion avec le code 1008 et la raison en français
 * ({@link WebSocketSessionRegistry#closeRefused}).
 */
@Component
class StompAuthorizationInterceptor implements ChannelInterceptor {

    private static final Logger LOGGER = LoggerFactory.getLogger(StompAuthorizationInterceptor.class);
    private static final String BEARER_PREFIX = "Bearer ";
    private static final String AUTHORIZATION = "Authorization";

    private final JwtDecoder jwtDecoder;
    private final WebSocketSessionRegistry sessions;

    StompAuthorizationInterceptor(JwtDecoder jwtDecoder, WebSocketSessionRegistry sessions) {
        this.jwtDecoder = jwtDecoder;
        this.sessions = sessions;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message; // battement de cœur
        }
        StompCommand command = accessor.getCommand();
        switch (command) {
            case CONNECT, STOMP -> authenticate(accessor);
            case SUBSCRIBE -> authorizeSubscription(accessor);
            case UNSUBSCRIBE, DISCONNECT -> {
                // toujours permis : on peut cesser d'écouter ou partir
            }
            default -> throw refusal(accessor, "Cette action n'est pas autorisée sur le WebSocket.");
        }
        return message;
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader(AUTHORIZATION);
        if (header == null || !header.startsWith(BEARER_PREFIX)) {
            throw refusal(accessor, "Jeton d'accès absent : reconnectez-vous.");
        }
        Jwt jwt;
        try {
            jwt = jwtDecoder.decode(header.substring(BEARER_PREFIX.length()));
        } catch (JwtException error) {
            throw refusal(accessor, "Jeton d'accès expiré ou invalide : reconnectez-vous.");
        }
        Collection<GrantedAuthority> authorities = SecurityConfiguration.authoritiesOf(jwt);
        accessor.setUser(new JwtAuthenticationToken(jwt, authorities, jwt.getSubject()));
        sessions.registerExpiry(accessor.getSessionId(), jwt.getExpiresAt());
    }

    private void authorizeSubscription(StompHeaderAccessor accessor) {
        if (!(accessor.getUser() instanceof JwtAuthenticationToken authentication)
                || sessions.isExpired(accessor.getSessionId())) {
            throw refusal(accessor, "Session expirée : reconnectez-vous.");
        }
        Set<String> authorities = authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .collect(Collectors.toUnmodifiableSet());
        StompDestinationPolicy.refusalReason(accessor.getDestination(), authorities)
                .ifPresent(reason -> {
                    throw refusal(accessor, reason);
                });
    }

    /**
     * Refus : la connexion est fermée tout de suite (code 1008, raison en français), puis l'exception
     * arrête le traitement de la trame.
     */
    private AccessDeniedException refusal(StompHeaderAccessor accessor, String reason) {
        LOGGER.atWarn()
                .addKeyValue("command", accessor.getCommand())
                .addKeyValue("destination", accessor.getDestination())
                .log("Trame WebSocket refusée");
        sessions.closeRefused(accessor.getSessionId(), reason);
        return new AccessDeniedException(reason);
    }
}
