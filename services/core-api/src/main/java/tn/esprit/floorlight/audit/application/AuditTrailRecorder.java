package tn.esprit.floorlight.audit.application;

import java.time.Clock;
import java.util.stream.Collectors;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.audit.domain.AuditChain;
import tn.esprit.floorlight.audit.domain.AuditEntries;
import tn.esprit.floorlight.audit.domain.AuditEntry;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.RequestCorrelation;

/**
 * Écrit chaque {@link AuditableAction} dans le journal chaîné (SEC-07, EXT-07).
 *
 * <p>Écouteur <strong>synchrone</strong> : il s'exécute dans la transaction de l'action (ADR-005 §5).
 * Si l'écriture échoue, l'action est annulée ; si l'action est annulée, la ligne l'est aussi.
 */
@Component
class AuditTrailRecorder {

    private final AuditEntries entries;
    private final AuditChain chain;
    private final Clock clock;

    AuditTrailRecorder(AuditEntries entries, AuditChain chain, Clock clock) {
        this.entries = entries;
        this.chain = chain;
        this.clock = clock;
    }

    @EventListener
    @Transactional
    void record(AuditableAction action) {
        AuditEntry entry = new AuditEntry(
                null,
                clock.instant(),
                action.actorId(),
                action.actorRoles().stream().sorted().collect(Collectors.joining(",")),
                action.action().name(),
                action.targetType(),
                action.targetId(),
                action.details(),
                RequestCorrelation.currentId(),
                null,
                null);
        entries.lockForAppend();
        String previousHash = entries.lastHash().orElse(AuditChain.GENESIS_HASH);
        entries.insert(chain.seal(entry, previousHash));
    }
}
