package tn.esprit.floorlight.identity.api;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import tn.esprit.floorlight.identity.domain.DeviceFingerprint;

/**
 * L'appareil d'une requête (EXT-52) : le réseau vient de l'adresse que le gateway a écrite, jamais du
 * début de X-Forwarded-For, que le client écrit lui-même (ADR-051 D8).
 */
class DeviceOfRequestTest {

    private static final String CHROME_ON_MAC =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/142.0 Safari/537.36";

    @Test
    void aForgedForwardedForDoesNotChooseTheNetwork() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("User-Agent", CHROME_ON_MAC);
        request.addHeader("X-Forwarded-For", "198.51.100.66, 203.0.113.50, 172.18.0.9");
        request.addHeader("X-Floorlight-Client-Address", "203.0.113.50");

        DeviceFingerprint device = DeviceOfRequest.of(request);

        assertThat(device.label()).isEqualTo("Chrome sur macOS");
        assertThat(device.networkPrefix()).isEqualTo("203.0.113");
    }

    @Test
    void withoutTheGatewayHeaderTheConnectionAddressIsUsed() {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("User-Agent", CHROME_ON_MAC);
        request.addHeader("X-Forwarded-For", "198.51.100.66");
        request.setRemoteAddr("172.18.0.9");

        assertThat(DeviceOfRequest.of(request).networkPrefix()).isEqualTo("172.18.0");
    }
}
