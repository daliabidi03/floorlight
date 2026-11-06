package tn.esprit.floorlight.audit.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.support.IntegrationTest;

/**
 * Actions d'audit des autres services (ADR-007 D12) : inscrites dans le journal chaîné, une seule
 * fois, et seulement si l'appelant présente le jeton de service.
 */
@IntegrationTest
class InternalAuditIntegrationTest {

    private static final String ROUTE = "/internal/v1/audit-events";
    private static final String ADMIN_ID = "8f2c6a9e-3b1d-4c7a-9e5f-1a2b3c4d5e6f";

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private static String event(UUID eventId, String action) {
        return """
                {"eventId": "%s", "service": "market-engine", "occurredAt": "2026-10-28T10:00:00Z",
                 "actorId": "%s", "actorRoles": ["ADMIN"], "action": "%s",
                 "targetType": "ENGINE_SETTINGS", "targetId": "market-engine",
                 "details": {"mode": "SIMULATED → HISTORICAL_REPLAY", "replaySpeed": "60 → 1000"}}
                """.formatted(eventId, ADMIN_ID, action);
    }

    private MvcTestResult send(String body, String token) {
        var request = mockMvc.post()
                .uri(ROUTE)
                .contentType(MediaType.APPLICATION_JSON)
                .header("X-Correlation-Id", "reglages-1")
                .content(body);
        return token == null
                ? request.exchange()
                : request.header("X-Internal-Token", token).exchange();
    }

    /** Lignes du journal inscrites pour market-engine avec le correlation-id de ces tests. */
    private int marketEngineEntries() {
        return jdbcTemplate.queryForObject(
                "SELECT count(*) FROM core.audit_logs WHERE action = 'SIMULATION_SETTINGS_CHANGED'"
                        + " AND correlation_id = 'reglages-1' AND details ->> 'service' = 'market-engine'",
                Integer.class);
    }

    @Test
    void anActionOfAnotherServiceIsChainedOnceWithItsCorrelationId() {
        UUID eventId = UUID.randomUUID();
        int before = marketEngineEntries();

        assertThat(send(event(eventId, "SIMULATION_SETTINGS_CHANGED"), TestKeys.INTERNAL_API_TOKEN))
                .hasStatus(202);
        assertThat(send(event(eventId, "SIMULATION_SETTINGS_CHANGED"), TestKeys.INTERNAL_API_TOKEN))
                .as("même action livrée deux fois : rien n'est refait")
                .hasStatus(200)
                .bodyJson()
                .extractingPath("$.isRecorded")
                .isEqualTo(false);

        assertThat(marketEngineEntries()).isEqualTo(before + 1);
        Map<String, Object> entry = jdbcTemplate.queryForMap(
                "SELECT actor_id, actor_roles, target_type, details ->> 'occurredAt' AS occurred_at"
                        + " FROM core.audit_logs WHERE action = 'SIMULATION_SETTINGS_CHANGED' ORDER BY id DESC LIMIT 1");
        assertThat(entry.get("actor_id")).hasToString(ADMIN_ID);
        assertThat(entry).containsEntry("actor_roles", "ADMIN").containsEntry("target_type", "ENGINE_SETTINGS");
        assertThat(entry).containsEntry("occurred_at", "2026-10-28T10:00:00Z");
    }

    @Test
    void aChangeOfModelParametersIsChainedWithItsLabel() {
        String count = "SELECT count(*) FROM core.audit_logs WHERE action = 'SIMULATION_PARAMETERS_CHANGED'";
        int before = jdbcTemplate.queryForObject(count, Integer.class);

        assertThat(send(event(UUID.randomUUID(), "SIMULATION_PARAMETERS_CHANGED"), TestKeys.INTERNAL_API_TOKEN))
                .hasStatus(202);

        assertThat(jdbcTemplate.queryForObject(count, Integer.class)).isEqualTo(before + 1);
        assertThat(AuditAction.SIMULATION_PARAMETERS_CHANGED.label()).isEqualTo("Paramètres des modèles modifiés");
    }

    @ParameterizedTest
    @ValueSource(
            strings = {
                "NEWS_FEED_CREATED",
                "NEWS_FEED_UPDATED",
                "NEWS_FEED_STATUS_CHANGED",
                "INSTRUMENT_CREATED",
                "INSTRUMENT_UPDATED",
                "INSTRUMENT_STATUS_CHANGED",
                "DATA_SOURCE_UPDATED",
                "DATA_REFRESH_REQUESTED",
                "AI_MODEL_TRAINED",
                "AI_MODEL_ACTIVATED",
                "AI_ANALYSIS_STARTED",
                "AI_DATASET_EXCLUDED",
                "AI_DATASET_USED",
                "MARKET_SCENARIO_CREATED",
                "MARKET_SCENARIO_UPDATED",
                "MARKET_SCENARIO_ARCHIVED",
                "MARKET_SCENARIO_RESTORED",
                "STRESS_SCENARIO_CREATED",
                "STRESS_SCENARIO_UPDATED",
                "STRESS_SCENARIO_ARCHIVED",
                "STRESS_SCENARIO_RESTORED",
                "STRESS_THRESHOLD_CHANGED"
            })
    void theAdministrationOfMarketDataAndModelsIsChained(String action) {
        String count = "SELECT count(*) FROM core.audit_logs WHERE action = ?";
        int before = jdbcTemplate.queryForObject(count, Integer.class, action);

        assertThat(send(event(UUID.randomUUID(), action), TestKeys.INTERNAL_API_TOKEN))
                .hasStatus(202);

        assertThat(jdbcTemplate.queryForObject(count, Integer.class, action)).isEqualTo(before + 1);
    }

    @Test
    void withoutTheServiceTokenNothingIsWritten() {
        UUID eventId = UUID.randomUUID();

        assertThat(send(event(eventId, "SIMULATION_SETTINGS_CHANGED"), null)).hasStatus(401);
        assertThat(send(event(eventId, "SIMULATION_SETTINGS_CHANGED"), "jeton-invente"))
                .hasStatus(401)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("INTERNAL_CALLER_UNKNOWN");
        assertThat(jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.audit_external_events WHERE event_id = ?", Integer.class, eventId))
                .isZero();
    }

    @Test
    void anotherServiceCannotWriteAnyAction() {
        // Une action réservée à core-api (ex. un changement de rôles) ne peut pas être inscrite
        assertThat(send(event(UUID.randomUUID(), "ROLES_CHANGED"), TestKeys.INTERNAL_API_TOKEN))
                .hasStatus(400)
                .bodyJson()
                .extractingPath("$.code")
                .isEqualTo("AUDIT_ACTION_NOT_ALLOWED");
    }

    @Test
    void anIncompleteEventIsRefused() {
        assertThat(send("{\"eventId\": \"pas un identifiant\"}", TestKeys.INTERNAL_API_TOKEN))
                .hasStatus(400);
    }
}
