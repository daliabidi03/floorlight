package tn.esprit.floorlight.shared.infrastructure.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import tn.esprit.floorlight.identity.application.ExpiredSessionPurge;
import tn.esprit.floorlight.support.ApiClient;
import tn.esprit.floorlight.support.IntegrationTest;
import tn.esprit.floorlight.support.RecordingIdentityMailer;
import tools.jackson.databind.json.JsonMapper;

/**
 * Rétention des données techniques (ADR-018 D7) : jetons expirés depuis plus de 30 jours,
 * événements internes traités depuis plus de 7 jours. Les tables en ajout seul et le journal
 * d'audit ne perdent jamais une ligne ; chaque purge qui efface quelque chose y est inscrite.
 */
@IntegrationTest
class RetentionPurgeIntegrationTest {

    private static final Duration DAY = Duration.ofDays(1);

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ExpiredSessionPurge sessionPurge;

    @Autowired
    private CompletedEventPurge eventPurge;

    @Autowired
    private MockMvcTester mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private RecordingIdentityMailer mailer;

    private UUID userId;

    @BeforeEach
    void registerAClient() {
        ApiClient api = new ApiClient(mockMvc, jsonMapper, mailer);
        String accessToken = api.login(api.registerVerifiedClient("retention", "Trader"), ApiClient.STRONG_PASSWORD)
                .accessToken();
        userId = UUID.fromString(
                api.body(api.get("/api/v1/me", accessToken)).get("id").asString());
    }

    private UUID token(Instant expiresAt, UUID successor) {
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO core.refresh_tokens (id, user_id, token_hash, family_id, created_at, expires_at,"
                        + " revoked_at, successor_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                id,
                userId,
                "hash-" + id,
                UUID.randomUUID(),
                Timestamp.from(expiresAt.minus(Duration.ofDays(7))),
                Timestamp.from(expiresAt),
                successor == null ? null : Timestamp.from(expiresAt.minus(DAY)),
                successor);
        return id;
    }

    private boolean tokenExists(UUID id) {
        return jdbcTemplate.queryForObject("SELECT count(*) FROM core.refresh_tokens WHERE id = ?", Integer.class, id)
                == 1;
    }

    private UUID publication(Instant completedAt) {
        UUID id = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO core.event_publication (id, listener_id, event_type, serialized_event, publication_date,"
                        + " completion_date) VALUES (?, 'retention-test', 'Test', '{}', ?, ?)",
                id,
                Timestamp.from(completedAt == null ? Instant.now() : completedAt.minus(DAY)),
                completedAt == null ? null : Timestamp.from(completedAt));
        return id;
    }

    private boolean publicationExists(UUID id) {
        return jdbcTemplate.queryForObject(
                        "SELECT count(*) FROM core.event_publication WHERE id = ?", Integer.class, id)
                == 1;
    }

    private long count(String table) {
        return jdbcTemplate.queryForObject("SELECT count(*) FROM core." + table, Long.class);
    }

    private List<String> purgeEntries() {
        return jdbcTemplate.queryForList(
                "SELECT target_id || ':' || (details ->> 'rows') FROM core.audit_logs"
                        + " WHERE action = 'TECHNICAL_DATA_PURGED' ORDER BY id",
                String.class);
    }

    @Test
    void sessionsExpiredForMoreThanThirtyDaysAreDeletedAndTheOthersKept() {
        Instant now = Instant.now();
        UUID longExpired = token(now.minus(Duration.ofDays(31)), null);
        UUID recentlyExpired = token(now.minus(Duration.ofDays(29)), null);
        UUID active = token(now.plus(DAY), null);
        // Un jeton gardé désigne encore un successeur expiré depuis longtemps : la clé étrangère le protège
        UUID referencedSuccessor = token(now.minus(Duration.ofDays(40)), null);
        UUID keptPredecessor = token(now.minus(Duration.ofDays(10)), referencedSuccessor);
        // Une chaîne entièrement expirée part d'un seul coup
        UUID oldSuccessor = token(now.minus(Duration.ofDays(35)), null);
        UUID oldPredecessor = token(now.minus(Duration.ofDays(36)), oldSuccessor);
        List<String> entriesBefore = purgeEntries();

        int deleted = sessionPurge.purge();

        assertThat(deleted).isGreaterThanOrEqualTo(3);
        assertThat(tokenExists(longExpired)).isFalse();
        assertThat(tokenExists(oldSuccessor)).isFalse();
        assertThat(tokenExists(oldPredecessor)).isFalse();
        assertThat(tokenExists(recentlyExpired)).isTrue();
        assertThat(tokenExists(active)).isTrue();
        assertThat(tokenExists(referencedSuccessor)).isTrue();
        assertThat(tokenExists(keptPredecessor)).isTrue();
        assertThat(purgeEntries()).hasSize(entriesBefore.size() + 1).last().isEqualTo("refresh_tokens:" + deleted);
    }

    @Test
    void eventsCompletedForMoreThanSevenDaysAreDeletedButNeverAnUnfinishedOne() {
        Instant now = Instant.now();
        UUID old = publication(now.minus(Duration.ofDays(8)));
        UUID recent = publication(now.minus(Duration.ofDays(6)));
        UUID unfinished = publication(null);
        List<String> entriesBefore = purgeEntries();

        int deleted = eventPurge.purge();

        assertThat(deleted).isGreaterThanOrEqualTo(1);
        assertThat(publicationExists(old)).isFalse();
        assertThat(publicationExists(recent)).isTrue();
        assertThat(publicationExists(unfinished)).isTrue();
        assertThat(purgeEntries()).hasSize(entriesBefore.size() + 1).last().isEqualTo("event_publication:" + deleted);
        jdbcTemplate.update("DELETE FROM core.event_publication WHERE listener_id = 'retention-test'");
    }

    @Test
    void aPurgeWithNothingToDeleteWritesNothingAndAppendOnlyTablesNeverLoseARow() {
        sessionPurge.purge();
        eventPurge.purge();
        long auditBefore = count("audit_logs");
        long executionsBefore = count("executions");
        long transactionsBefore = count("portfolio_transactions");

        assertThat(sessionPurge.purge()).isZero();
        assertThat(eventPurge.purge()).isZero();

        assertThat(count("audit_logs")).isEqualTo(auditBefore);
        assertThat(count("executions")).isEqualTo(executionsBefore);
        assertThat(count("portfolio_transactions")).isEqualTo(transactionsBefore);
    }
}
