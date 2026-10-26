package tn.esprit.salledemarche;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.salledemarche.shared.infrastructure.web.CorrelationIdFilter;

/** core-api démarré en entier sur un vrai PostgreSQL : migrations, routes, santé, métriques, contrat. */
@SpringBootTest
@AutoConfigureMockMvc
// Les tests désactivent l'export des métriques par défaut : on le réactive pour vérifier Prometheus.
@AutoConfigureMetrics
@Import(TestcontainersConfiguration.class)
class CoreApiIntegrationTest {

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void flywayHasAppliedTheMigrationsInTheCoreSchema() {
        Integer applied = jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.flyway_schema_history WHERE success", Integer.class);

        assertThat(applied).isGreaterThanOrEqualTo(1);
    }

    @Test
    void platformInfoNamesFloorlight() {
        assertThat(mockMvc.get().uri("/api/v1/platform/info"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.name")
                .isEqualTo("Floorlight");
    }

    @Test
    void healthIsUpWithARealDatabase() {
        assertThat(mockMvc.get().uri("/api/v1/health"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.checks.database")
                .isEqualTo("UP");
    }

    @Test
    void everyResponseCarriesTheCorrelationId() {
        assertThat(mockMvc.get().uri("/api/v1/platform/info").header(CorrelationIdFilter.HEADER, "trace-99"))
                .hasHeader(CorrelationIdFilter.HEADER, "trace-99");
    }

    @Test
    void prometheusMetricsExposeRequestDurationsAsHistograms() {
        mockMvc.get().uri("/api/v1/platform/info").exchange();

        assertThat(mockMvc.get().uri("/actuator/prometheus"))
                .hasStatusOk()
                .bodyText()
                .contains("http_server_requests_seconds_bucket");
    }

    @Test
    void openApiContractDescribesThePublicOperations() {
        assertThat(mockMvc.get().uri("/v3/api-docs"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.paths['/api/v1/health'].get.operationId")
                .isEqualTo("getCoreApiHealth");
    }

    @Test
    void unknownRoutesAnswer404() {
        assertThat(mockMvc.get().uri("/api/v1/does-not-exist")).hasStatus(404);
    }
}
