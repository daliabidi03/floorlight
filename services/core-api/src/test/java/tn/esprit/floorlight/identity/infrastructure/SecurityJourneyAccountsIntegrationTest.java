package tn.esprit.floorlight.identity.infrastructure;

import static org.assertj.core.api.Assertions.assertThat;

import java.security.SecureRandom;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.support.IntegrationTest;

/**
 * Les comptes du parcours de sécurité d'avant V100 (V104, ADR-109 D20) : un client supprimé qui a
 * rejoué un jeton de rafraîchissement et qu'un compte de démonstration a supprimé n'est pas un
 * client réel. Un client réel supprimé par un vrai administrateur reste compté, et un client
 * supprimé sans rejeu aussi. Tout se passe dans une transaction annulée : le journal d'audit de la
 * base de test n'en garde rien.
 */
@IntegrationTest
class SecurityJourneyAccountsIntegrationTest {

    private static final SecureRandom RANDOM = new SecureRandom();

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private TransactionTemplate transactionTemplate;

    @Test
    void onlyTheSecurityJourneySignatureMarksADeletedClientAsATestAccount() {
        transactionTemplate.executeWithoutResult(status -> {
            UUID demoAdmin = user("Admin (essai)", "COLLABORATOR", "ACTIVE", true);
            UUID realAdmin = user("Vraie administratrice", "COLLABORATOR", "ACTIVE", false);
            UUID journey = user("Compte supprimé", "CLIENT", "DELETED", false);
            UUID deletedByRealAdmin = user("Compte supprimé", "CLIENT", "DELETED", false);
            UUID deletedWithoutReuse = user("Compte supprimé", "CLIENT", "DELETED", false);
            audit(journey, "REFRESH_TOKEN_REUSED", null);
            audit(demoAdmin, "USER_DELETED_BY_ADMIN", journey);
            audit(deletedByRealAdmin, "REFRESH_TOKEN_REUSED", null);
            audit(realAdmin, "USER_DELETED_BY_ADMIN", deletedByRealAdmin);
            audit(demoAdmin, "USER_DELETED_BY_ADMIN", deletedWithoutReuse);

            // La base de test est partagée : d'autres parcours y laissent la même signature, et la
            // fonction les marque aussi. Le test lit donc ses propres comptes, pas le total.
            Integer marked = jdbc.queryForObject("SELECT core.mark_security_journey_accounts()", Integer.class);

            assertThat(marked).isPositive();
            assertThat(isTestAccount(journey)).isTrue();
            assertThat(isTestAccount(deletedByRealAdmin)).isFalse();
            assertThat(isTestAccount(deletedWithoutReuse)).isFalse();
            status.setRollbackOnly();
        });
    }

    private UUID user(String name, String accountType, String status, boolean isTestAccount) {
        UUID id = UUID.randomUUID();
        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update("""
                INSERT INTO core.users (id, display_name, account_type, status, created_at, updated_at, is_test_account)
                VALUES (?, ?, ?, ?, ?, ?, ?)""", id, name, accountType, status, now, now, isTestAccount);
        return id;
    }

    private void audit(UUID actor, String action, UUID target) {
        jdbc.update(
                """
                INSERT INTO core.audit_logs (occurred_at, actor_id, actor_roles, action, target_type, target_id,
                                             details, previous_hash, hash)
                VALUES (?, ?, 'TRADER', ?, ?, ?, CAST('{}' AS jsonb), ?, ?)""",
                Timestamp.from(Instant.now()),
                actor,
                action,
                target == null ? null : "USER",
                target == null ? null : target.toString(),
                randomHash(),
                randomHash());
    }

    private boolean isTestAccount(UUID id) {
        return Boolean.TRUE.equals(
                jdbc.queryForObject("SELECT is_test_account FROM core.users WHERE id = ?", Boolean.class, id));
    }

    private static String randomHash() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return HexFormat.of().formatHex(bytes);
    }
}
