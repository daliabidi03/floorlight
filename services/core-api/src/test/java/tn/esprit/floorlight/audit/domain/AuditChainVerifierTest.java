package tn.esprit.floorlight.audit.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.audit.domain.AuditChainVerifier.Problem;

/** Détection des altérations : contenu modifié, ligne supprimée, ligne insérée, empreinte falsifiée. */
class AuditChainVerifierTest {

    private final AuditChain chain = new AuditChain(new byte[32]);

    /** Chaîne de {@code count} lignes valides, numérotées à partir de 1. */
    private List<AuditEntry> validChain(int count) {
        List<AuditEntry> entries = new ArrayList<>();
        String previousHash = AuditChain.GENESIS_HASH;
        for (long id = 1; id <= count; id++) {
            AuditEntry entry = new AuditEntry(
                    id,
                    Instant.parse("2026-10-27T10:00:00Z").plusSeconds(id),
                    null,
                    "",
                    "LOGIN_FAILED",
                    null,
                    null,
                    Map.of("reason", "WRONG_PASSWORD"),
                    null,
                    null,
                    null);
            AuditEntry sealed = chain.seal(entry, previousHash);
            entries.add(sealed);
            previousHash = sealed.hash();
        }
        return entries;
    }

    private AuditChainVerifier.Result verify(List<AuditEntry> entries) {
        AuditChainVerifier verifier = new AuditChainVerifier(chain);
        entries.forEach(verifier::accept);
        return verifier.result();
    }

    @Test
    void anIntactChainIsReportedWithItsLastHash() {
        List<AuditEntry> entries = validChain(3);

        AuditChainVerifier.Result result = verify(entries);

        assertThat(result.isIntact()).isTrue();
        assertThat(result.checkedCount()).isEqualTo(3);
        assertThat(result.lastHash()).isEqualTo(entries.get(2).hash());
        assertThat(result.firstBrokenEntryId()).isNull();
    }

    @Test
    void anEmptyChainIsIntact() {
        assertThat(verify(List.of()).isIntact()).isTrue();
    }

    @Test
    void detectsALineWhoseContentWasModified() {
        List<AuditEntry> entries = validChain(3);
        AuditEntry original = entries.get(1);
        entries.set(
                1,
                new AuditEntry(
                        original.id(),
                        original.occurredAt(),
                        original.actorId(),
                        original.actorRoles(),
                        "LOGIN_SUCCEEDED",
                        original.targetType(),
                        original.targetId(),
                        original.details(),
                        original.correlationId(),
                        original.previousHash(),
                        original.hash()));

        AuditChainVerifier.Result result = verify(entries);

        assertThat(result.isIntact()).isFalse();
        assertThat(result.firstBrokenEntryId()).isEqualTo(2L);
        assertThat(result.problem()).isEqualTo(Problem.CONTENT_MODIFIED);
        assertThat(result.checkedCount()).isEqualTo(1);
    }

    @Test
    void detectsADeletedLineOnTheFollowingLine() {
        List<AuditEntry> entries = validChain(3);
        entries.remove(1);

        AuditChainVerifier.Result result = verify(entries);

        assertThat(result.firstBrokenEntryId()).isEqualTo(3L);
        assertThat(result.problem()).isEqualTo(Problem.CHAIN_BROKEN);
    }

    @Test
    void detectsAForgedHashEvenWhenTheNextLinePointsToIt() {
        List<AuditEntry> entries = validChain(2);
        AuditEntry first = entries.getFirst();
        String forgedHash = "f".repeat(64);
        entries.set(0, first.withChain(first.previousHash(), forgedHash));
        entries.set(1, entries.get(1).withChain(forgedHash, entries.get(1).hash()));

        AuditChainVerifier.Result result = verify(entries);

        assertThat(result.firstBrokenEntryId()).isEqualTo(1L);
        assertThat(result.problem()).isEqualTo(Problem.CONTENT_MODIFIED);
    }

    @Test
    void detectsALineInsertedWithoutTheKey() {
        List<AuditEntry> entries = validChain(2);
        AuditEntry forged = new AuditChain(new byte[] {
                    1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1
                })
                .seal(entries.get(1).withChain(null, null), entries.get(1).hash());
        entries.add(new AuditEntry(
                3L,
                forged.occurredAt(),
                forged.actorId(),
                forged.actorRoles(),
                forged.action(),
                forged.targetType(),
                forged.targetId(),
                forged.details(),
                forged.correlationId(),
                forged.previousHash(),
                forged.hash()));

        AuditChainVerifier.Result result = verify(entries);

        assertThat(result.firstBrokenEntryId()).isEqualTo(3L);
        assertThat(result.problem()).isEqualTo(Problem.CONTENT_MODIFIED);
    }
}
