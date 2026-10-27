package tn.esprit.floorlight.shared.infrastructure.websocket;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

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
}
