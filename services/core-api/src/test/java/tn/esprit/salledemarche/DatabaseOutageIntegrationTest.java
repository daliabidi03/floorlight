package tn.esprit.salledemarche;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Reproduit le bug du 26/10/2026 : base arrêtée, /api/v1/health attendait la connexion 30 s et le
 * gateway coupait en 504 au lieu de recevoir un 503 « base en panne ». La base est arrêtée pendant
 * le test : le contexte Spring est jeté ensuite pour ne pas gêner les autres tests.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class DatabaseOutageIntegrationTest {

    /** Le gateway attend au plus 10 s ; l'état doit arriver bien avant. */
    private static final Duration MAX_HEALTH_DURATION = Duration.ofSeconds(5);

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private PostgreSQLContainer postgres;

    @Test
    void healthAnswers503QuicklyWhenTheDatabaseIsDown() {
        postgres.stop();
        long startedAt = System.nanoTime();

        var response = mockMvc.get().uri("/api/v1/health").exchange();

        Duration elapsed = Duration.ofNanos(System.nanoTime() - startedAt);
        assertThat(response).hasStatus(HttpStatus.SERVICE_UNAVAILABLE);
        assertThat(response).bodyJson().extractingPath("$.checks.database").isEqualTo("DOWN");
        assertThat(elapsed).isLessThan(MAX_HEALTH_DURATION);
    }
}
