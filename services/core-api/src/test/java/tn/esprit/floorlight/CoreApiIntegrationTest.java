package tn.esprit.floorlight;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.metrics.test.autoconfigure.AutoConfigureMetrics;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.identity.domain.AccessTokenIssuer;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.shared.infrastructure.web.CorrelationIdFilter;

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

    @Autowired
    private AccessTokenIssuer accessTokenIssuer;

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

    /** Sans jeton, une route inconnue répond 401 comme les autres : on ne révèle pas quelles routes existent. */
    @Test
    void unknownRoutesAnswer401WithoutTokenAnd404WithAValidToken() {
        assertThat(mockMvc.get().uri("/api/v1/does-not-exist")).hasStatus(401);

        String token = accessTokenIssuer
                .issue(UUID.randomUUID(), Set.of("TRADER"), Set.of("market:read"), AccountType.CLIENT)
                .value();
        assertThat(mockMvc.get().uri("/api/v1/does-not-exist").header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .hasStatus(404)
                .bodyJson()
                .extractingPath("$.title")
                .isEqualTo("Introuvable");
    }

    /** Contrat exact pour le client généré : champs des réponses obligatoires, valeurs absentes en null. */
    @Test
    void openApiDeclaresResponseFieldsAsAlwaysPresentAndSaysWhichMayBeNull() {
        var contract =
                assertThat(mockMvc.get().uri("/v3/api-docs")).hasStatusOk().bodyJson();

        contract.extractingPath("$.components.schemas.AccountResponse.required")
                .asArray()
                .contains("id", "email", "roles", "permissions", "isTotpEnabled", "lastLoginAt");
        contract.extractingPath("$.components.schemas.AccountResponse.properties.email.type")
                .asArray()
                .containsExactly("string", "null");
        contract.extractingPath("$.components.schemas.AccountResponse.properties.id.type")
                .isEqualTo("string");
        contract.extractingPath("$.components.schemas.LoginResponse.properties.challengeToken.type")
                .asArray()
                .containsExactly("string", "null");
        // AUD-25 : chez qui part une question de Dali, ajouté sans rien retirer
        contract.extractingPath("$.components.schemas.DaliSuggestionsResponse.required")
                .asArray()
                .containsExactlyInAnyOrder("questions", "writer");
        contract.extractingPath("$.components.schemas.DaliSuggestionsResponse.properties.writer.type")
                .asArray()
                .containsExactly("object", "null");
        contract.extractingPath("$.components.schemas.DaliWriterResponse.required")
                .asArray()
                .containsExactlyInAnyOrder("provider", "isExternal");
        // AUD-28 : la population des comptes de parcours, ajoutée sans rien retirer
        contract.extractingPath("$.components.schemas.StatisticsResponse.properties.population.enum")
                .asArray()
                .containsExactly("ALL", "REAL", "DEMO", "TEST");
    }

    @Test
    void openApiDescribesEveryErrorWithTheProblemDetailsFormat() {
        var contract =
                assertThat(mockMvc.get().uri("/v3/api-docs")).hasStatusOk().bodyJson();

        contract.extractingPath(
                        "$.paths['/api/v1/auth/login'].post.responses['401'].content['application/problem+json']"
                                + ".schema.$ref")
                .isEqualTo("#/components/schemas/ProblemDetail");
        contract.extractingPath("$.components.schemas.ProblemDetail.required")
                .asArray()
                .contains("code", "detail", "status");
        // La santé garde son propre corps en 503 : l'écran Supervision y lit l'état de chaque dépendance
        contract.extractingPath("$.paths['/api/v1/health'].get.responses['503'].content['*/*'].schema.$ref")
                .isEqualTo("#/components/schemas/ServiceHealthResponse");
    }
}
