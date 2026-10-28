package tn.esprit.floorlight.shared.infrastructure.websocket;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import jakarta.websocket.Session;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.util.HashMap;
import java.util.Map;
import org.apache.tomcat.websocket.Constants;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.adapter.standard.StandardWebSocketSession;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;

class WebSocketSessionRegistryTest {

    @Test
    void aShortReasonIsKeptAsIs() {
        String reason = "Permission requise : market:read.";

        assertThat(WebSocketSessionRegistry.fitToCloseFrame(reason)).isEqualTo(reason);
    }

    @Test
    void aLongReasonIsCutToTheCloseFrameLimitCountedInBytes() {
        // 100 « é » = 200 octets en UTF-8 : on garde 61 caractères (122 octets), le 62e dépasserait 123.
        String reason = "é".repeat(100);

        String fitted = WebSocketSessionRegistry.fitToCloseFrame(reason);

        assertThat(fitted).isEqualTo("é".repeat(61));
        assertThat(fitted.getBytes(StandardCharsets.UTF_8)).hasSizeLessThanOrEqualTo(123);
    }

    @Test
    void tomcatHasFiveSecondsNotFiftyMillisecondsToSendTheCloseFrameWithItsReason() throws Exception {
        // Par défaut, Tomcat n'attend que 50 ms pour envoyer une fermeture autre que 1000, puis coupe la
        // connexion sans trame : le navigateur reçoit 1006, sans la raison du refus (constaté en CI).
        Map<String, Object> userProperties = new HashMap<>();
        Session tomcatSession = mock(Session.class);
        when(tomcatSession.getUserProperties()).thenReturn(userProperties);
        when(tomcatSession.getId()).thenReturn("connexion-1");
        StandardWebSocketSession session = new StandardWebSocketSession(new HttpHeaders(), Map.of(), null, null);
        session.initializeNativeSession(tomcatSession);
        WebSocketHandler handler =
                new WebSocketSessionRegistry(Clock.systemUTC()).decorate(new AbstractWebSocketHandler() {});

        handler.afterConnectionEstablished(session);

        assertThat(userProperties).containsEntry(Constants.ABNORMAL_SESSION_CLOSE_SEND_TIMEOUT_PROPERTY, 5_000L);
    }
}
