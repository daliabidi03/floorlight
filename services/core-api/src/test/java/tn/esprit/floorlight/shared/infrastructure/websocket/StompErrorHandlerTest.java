package tn.esprit.floorlight.shared.infrastructure.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;

class StompErrorHandlerTest {

    private final StompErrorHandler handler = new StompErrorHandler();
    private final Message<byte[]> subscribe = MessageBuilder.createMessage(
            new byte[0], StompHeaderAccessor.create(StompCommand.SUBSCRIBE).getMessageHeaders());

    @Test
    void aRefusalSendsNoErrorFrameBecauseTheConnectionIsAlreadyClosedWithItsReason() {
        // Une trame ERROR ferait refermer la connexion par Spring (1002) pendant notre fermeture
        // (1008) : la connexion était alors coupée brutalement (1006, constaté en CI).
        MessageDeliveryException refusal =
                new MessageDeliveryException(subscribe, new AccessDeniedException("Permission requise : market:read."));

        assertThat(handler.handleClientMessageProcessingError(subscribe, refusal))
                .isNull();
    }

    @Test
    void anyOtherErrorIsReportedWithoutTechnicalDetail() {
        Message<byte[]> error =
                handler.handleClientMessageProcessingError(subscribe, new IllegalStateException("détail interne"));

        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(error);
        assertThat(accessor.getCommand()).isEqualTo(StompCommand.ERROR);
        assertThat(accessor.getMessage()).isEqualTo("Erreur de la connexion temps réel.");
    }
}
