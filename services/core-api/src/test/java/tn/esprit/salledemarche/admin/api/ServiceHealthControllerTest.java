package tn.esprit.salledemarche.admin.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.salledemarche.admin.application.ServiceHealthService;
import tn.esprit.salledemarche.admin.domain.ComponentStatus;
import tn.esprit.salledemarche.admin.domain.ServiceHealth;

@WebMvcTest(ServiceHealthController.class)
class ServiceHealthControllerTest {

    @Autowired
    private MockMvcTester mockMvc;

    @MockitoBean
    private ServiceHealthService serviceHealthService;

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
}
