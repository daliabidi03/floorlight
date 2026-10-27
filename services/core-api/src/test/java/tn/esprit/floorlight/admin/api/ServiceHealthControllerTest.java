package tn.esprit.floorlight.admin.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.admin.application.ServiceHealthService;
import tn.esprit.floorlight.admin.domain.ComponentStatus;
import tn.esprit.floorlight.admin.domain.ServiceHealth;
import tn.esprit.floorlight.shared.infrastructure.security.SecurityConfiguration;

/**
 * Le contrôleur avec la <strong>vraie</strong> configuration de sécurité : la route de santé doit rester
 * publique (Docker, gateway, écran Supervision), même si le navigateur envoie un jeton périmé.
 */
@WebMvcTest(ServiceHealthController.class)
@Import(SecurityConfiguration.class)
class ServiceHealthControllerTest {

    @Autowired
    private MockMvcTester mockMvc;

    @MockitoBean
    private ServiceHealthService serviceHealthService;

    /** Jamais appelé sur une route publique : un jeton présent n'y est même pas lu. */
    @MockitoBean
    private JwtDecoder jwtDecoder;

    @Test
    void answers200WithTheStateOfEachDependencyWhenEverythingIsUp() {
        when(serviceHealthService.currentHealth())
                .thenReturn(ServiceHealth.of("core-api", "0.1.0", Map.of("database", ComponentStatus.UP)));

        assertThat(mockMvc.get().uri("/api/v1/health")).hasStatusOk().bodyJson().isEqualTo("""
                        {"status":"UP","service":"core-api","version":"0.1.0","checks":{"database":"UP"}}
                        """);
    }

    @Test
    void answers503WhenTheDatabaseDoesNotAnswer() {
        when(serviceHealthService.currentHealth())
                .thenReturn(ServiceHealth.of("core-api", "0.1.0", Map.of("database", ComponentStatus.DOWN)));

        assertThat(mockMvc.get().uri("/api/v1/health"))
                .hasStatus(HttpStatus.SERVICE_UNAVAILABLE)
                .bodyJson()
                .extractingPath("$.status")
                .isEqualTo("DOWN");
    }

    @Test
    void staysPublicEvenWithAnInvalidTokenWhichIsNotEvenRead() {
        when(serviceHealthService.currentHealth())
                .thenReturn(ServiceHealth.of("core-api", "0.1.0", Map.of("database", ComponentStatus.UP)));

        assertThat(mockMvc.get().uri("/api/v1/health").header(HttpHeaders.AUTHORIZATION, "Bearer jeton-perime"))
                .hasStatusOk();
        verifyNoInteractions(jwtDecoder);
    }
}
