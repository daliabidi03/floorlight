package tn.esprit.floorlight.audit.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.assertj.MvcTestResult;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.TestcontainersConfiguration.TestKeys;
import tn.esprit.floorlight.identity.application.DemoAccountsService;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Journal d'audit chaîné (SEC-07, EXT-07) sur une vraie base : ajout seul garanti par la base,
 * écriture dans la transaction de l'action, chaîne intacte malgré des ajouts simultanés, et
 * <strong>détection d'une ligne modifiée ou supprimée à la main</strong> en contournant le trigger.
 *
 * <p>Ces tests altèrent la base : le contexte (et son conteneur PostgreSQL) est jeté à la fin.
 */
@IntegrationTest
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class AuditTrailIntegrationTest {

    private static final int CONCURRENT_WRITERS = 16;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    @Autowired
    private DemoAccountsService demoAccountsService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ApplicationEventPublisher events;

    @Autowired
    private TransactionTemplate transactionTemplate;

    private ApiClient api;
    private String adminToken;

    @BeforeEach
    void loginAsAdmin() {
        api = new ApiClient(mockMvc, jsonMapper, mailer);
        demoAccountsService.createMissingDemoAccounts(TestKeys.DEMO_ACCOUNTS_PASSWORD);
        adminToken = api.login("admin@floorlight.test", TestKeys.DEMO_ACCOUNTS_PASSWORD)
                .accessToken();
    }

    private JsonNode verify() {
        MvcTestResult result = api.post("/api/v1/admin/audit-logs/verification", Map.of(), adminToken);
        assertThat(result).hasStatusOk();
        return api.body(result);
    }

    private void publishInItsOwnTransaction(String reason) {
        transactionTemplate.executeWithoutResult(status -> events.publishEvent(
                new AuditableAction(null, Set.of(), AuditAction.LOGIN_FAILED, null, null, Map.of("reason", reason))));
    }

    @Test
    void theDatabaseItselfRefusesToModifyOrDeleteALine() {
        api.registerVerifiedClient("ajout-seul", "Ajout seul");

        assertThatThrownBy(() -> jdbcTemplate.update("UPDATE core.audit_logs SET action = 'LOGOUT'"))
                .isInstanceOf(DataAccessException.class)
                .rootCause()
                .hasMessageContaining("ajout seul");
        assertThatThrownBy(() -> jdbcTemplate.update("DELETE FROM core.audit_logs"))
                .isInstanceOf(DataAccessException.class)
                .rootCause()
                .hasMessageContaining("ajout seul");
        assertThatThrownBy(() -> jdbcTemplate.execute("TRUNCATE core.audit_logs"))
                .isInstanceOf(DataAccessException.class)
                .rootCause()
                .hasMessageContaining("ajout seul");
    }

    @Test
    void anActionAndItsAuditLineAreCommittedOrCancelledTogether() {
        Integer before = jdbcTemplate.queryForObject("SELECT count(*) FROM core.audit_logs", Integer.class);

        transactionTemplate.executeWithoutResult(status -> {
            events.publishEvent(new AuditableAction(
                    null, Set.of(), AuditAction.LOGIN_FAILED, null, null, Map.of("reason", "ANNULE")));
            status.setRollbackOnly();
        });

        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM core.audit_logs", Integer.class))
                .isEqualTo(before);
    }

    @Test
    void concurrentWritersAllChainToTheirPredecessor() throws Exception {
        Integer before = jdbcTemplate.queryForObject("SELECT count(*) FROM core.audit_logs", Integer.class);
        List<Callable<Void>> writers = new ArrayList<>();
        for (int writer = 0; writer < CONCURRENT_WRITERS; writer++) {
            String reason = "SIMULTANE_" + writer;
            writers.add(() -> {
                publishInItsOwnTransaction(reason);
                return null;
            });
        }
        try (ExecutorService pool = Executors.newFixedThreadPool(CONCURRENT_WRITERS)) {
            for (Future<Void> result : pool.invokeAll(writers)) {
                result.get();
            }
        }

        assertThat(jdbcTemplate.queryForObject("SELECT count(*) FROM core.audit_logs", Integer.class))
                .isEqualTo(before + CONCURRENT_WRITERS);
        assertThat(verify().get("isIntact").asBoolean()).isTrue();
    }

    @Test
    void aLineModifiedByHandIsDetectedEvenWhenTheTriggerIsBypassed() {
        publishInItsOwnTransaction("AVANT_ALTERATION");
        Long tamperedId = jdbcTemplate.queryForObject("SELECT max(id) FROM core.audit_logs", Long.class);
        publishInItsOwnTransaction("APRES_ALTERATION");
        assertThat(verify().get("isIntact").asBoolean()).isTrue();

        // Un administrateur de base contourne le trigger et réécrit une ligne
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.execute("SET LOCAL session_replication_role = replica");
            jdbcTemplate.update(
                    "UPDATE core.audit_logs SET details = '{\"reason\": \"RIEN_A_SIGNALER\"}' WHERE id = ?",
                    tamperedId);
        });

        JsonNode result = verify();
        assertThat(result.get("isIntact").asBoolean()).isFalse();
        assertThat(result.get("firstBrokenEntryId").asLong()).isEqualTo(tamperedId);
        assertThat(result.get("problem").asString()).isEqualTo("CONTENT_MODIFIED");
        assertThat(result.get("explanation").asString())
                .contains("Ligne n° " + tamperedId)
                .contains("modifié");

        restore(tamperedId, "AVANT_ALTERATION");
        assertThat(verify().get("isIntact").asBoolean()).isTrue();
    }

    @Test
    void aLineDeletedByHandIsDetectedOnTheNextLine() {
        publishInItsOwnTransaction("A_SUPPRIMER");
        Long deletedId = jdbcTemplate.queryForObject("SELECT max(id) FROM core.audit_logs", Long.class);
        Map<String, Object> saved = jdbcTemplate.queryForMap("SELECT * FROM core.audit_logs WHERE id = ?", deletedId);
        publishInItsOwnTransaction("SUIVANTE");
        Long nextId = jdbcTemplate.queryForObject("SELECT max(id) FROM core.audit_logs", Long.class);

        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.execute("SET LOCAL session_replication_role = replica");
            jdbcTemplate.update("DELETE FROM core.audit_logs WHERE id = ?", deletedId);
        });

        JsonNode result = verify();
        assertThat(result.get("isIntact").asBoolean()).isFalse();
        assertThat(result.get("firstBrokenEntryId").asLong()).isEqualTo(nextId);
        assertThat(result.get("problem").asString()).isEqualTo("CHAIN_BROKEN");

        reinsert(saved);
        assertThat(verify().get("isIntact").asBoolean()).isTrue();
    }

    @Test
    void theAdminSeesTheLinesWithLabelsAndPseudonymsAndCanFilterThem() {
        api.registerVerifiedClient("journal", "Journal");
        String userId = jdbcTemplate.queryForObject(
                "SELECT actor_id::text FROM core.audit_logs WHERE action = 'EMAIL_VERIFIED' ORDER BY id DESC LIMIT 1",
                String.class);

        MvcTestResult page = api.get("/api/v1/admin/audit-logs?actorId=" + userId, adminToken);

        assertThat(page).hasStatusOk();
        JsonNode items = api.body(page).get("items");
        assertThat(items.get(0).get("action").asString()).isEqualTo("EMAIL_VERIFIED");
        assertThat(items.get(0).get("actionLabel").asString()).isEqualTo("E-mail vérifié");
        assertThat(items.get(0).get("actorDisplayName").asString()).isEqualTo("Journal");
        assertThat(items.get(0).get("hash").asString()).hasSize(64);
        assertThat(api.body(page).get("totalCount").asLong()).isEqualTo(2);
        assertThat(api.get("/api/v1/admin/audit-logs?action=USER_REGISTERED&size=1", adminToken))
                .bodyJson()
                .extractingPath("$.items[0].action")
                .isEqualTo("USER_REGISTERED");
    }

    @Test
    void verifyingTheLogIsItselfAudited() {
        verify();

        assertThat(jdbcTemplate.queryForObject(
                        "SELECT action FROM core.audit_logs ORDER BY id DESC LIMIT 1", String.class))
                .isEqualTo("AUDIT_VERIFIED");
    }

    private void restore(Long id, String reason) {
        transactionTemplate.executeWithoutResult(status -> {
            jdbcTemplate.execute("SET LOCAL session_replication_role = replica");
            jdbcTemplate.update(
                    "UPDATE core.audit_logs SET details = CAST(? AS jsonb) WHERE id = ?",
                    "{\"reason\": \"" + reason + "\"}",
                    id);
        });
    }

    private void reinsert(Map<String, Object> line) {
        jdbcTemplate.update(
                """
                INSERT INTO core.audit_logs (id, occurred_at, actor_id, actor_roles, action, target_type, target_id,
                                             details, correlation_id, previous_hash, hash)
                OVERRIDING SYSTEM VALUE
                VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?, ?, ?)""",
                line.get("id"),
                line.get("occurred_at"),
                line.get("actor_id"),
                line.get("actor_roles"),
                line.get("action"),
                line.get("target_type"),
                line.get("target_id"),
                String.valueOf(line.get("details")),
                line.get("correlation_id"),
                line.get("previous_hash"),
                line.get("hash"));
    }

    @Test
    void anUnknownActorIdStaysUnresolvedWithoutError() {
        assertThat(api.get("/api/v1/admin/audit-logs?actorId=" + UUID.randomUUID(), adminToken))
                .bodyJson()
                .extractingPath("$.totalCount")
                .isEqualTo(0);
    }
}
