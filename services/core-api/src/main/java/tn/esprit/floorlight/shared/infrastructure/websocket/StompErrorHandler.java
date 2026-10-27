package tn.esprit.floorlight.shared.infrastructure.websocket;

import org.springframework.messaging.Message;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.socket.messaging.StompSubProtocolErrorHandler;

/**
 * Trame ERROR envoyée au navigateur : la raison du refus en français, sans détail technique
 * (ni trace, ni nom de classe).
 */
class StompErrorHandler extends StompSubProtocolErrorHandler {

    private static final String GENERIC_MESSAGE = "Erreur de la connexion temps réel.";

    @Override
    public Message<byte[]> handleClientMessageProcessingError(Message<byte[]> clientMessage, Throwable error) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.ERROR);
        accessor.setMessage(reasonOf(error));
        accessor.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }

    private static String reasonOf(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof AccessDeniedException denied && denied.getMessage() != null) {
                return denied.getMessage();
            }
        }
        return GENERIC_MESSAGE;
    }
}
