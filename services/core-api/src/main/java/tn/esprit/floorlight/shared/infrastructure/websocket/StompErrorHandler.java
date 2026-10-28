package tn.esprit.floorlight.shared.infrastructure.websocket;

import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.socket.messaging.StompSubProtocolErrorHandler;

/**
 * Erreurs d'une trame reçue du navigateur.
 *
 * <ul>
 *   <li>Refus (jeton, permission, destination, envoi) : aucune trame ERROR. La connexion est déjà
 *       fermée par {@link StompAuthorizationInterceptor}, avec le code 1008 et la raison en français
 *       (ADR-007 D7). Une trame ERROR ferait refermer la connexion par Spring (code 1002) pendant cette
 *       fermeture : elle était alors coupée brutalement (code 1006, constaté en CI).
 *   <li>Toute autre erreur : trame ERROR avec un message générique, sans détail technique (ni trace, ni
 *       nom de classe).
 * </ul>
 */
class StompErrorHandler extends StompSubProtocolErrorHandler {

    private static final String GENERIC_MESSAGE = "Erreur de la connexion temps réel.";

    @Override
    public Message<byte[]> handleClientMessageProcessingError(Message<byte[]> clientMessage, Throwable error) {
        if (isRefusal(error)) {
            return null;
        }
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.ERROR);
        accessor.setMessage(GENERIC_MESSAGE);
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private static boolean isRefusal(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof AccessDeniedException) {
                return true;
            }
        }
        return false;
    }
}
