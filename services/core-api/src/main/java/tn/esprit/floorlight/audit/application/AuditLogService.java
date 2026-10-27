package tn.esprit.floorlight.audit.application;

import java.time.Clock;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.audit.domain.AuditChain;
import tn.esprit.floorlight.audit.domain.AuditChainVerifier;
import tn.esprit.floorlight.audit.domain.AuditEntries;
import tn.esprit.floorlight.audit.domain.AuditEntry;
import tn.esprit.floorlight.audit.domain.AuditPage;
import tn.esprit.floorlight.audit.domain.AuditSearchCriteria;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/** Consultation et vérification du journal d'audit par l'administrateur (SEC-07, EXT-07). */
@Service
public class AuditLogService {

    public static final int MAX_PAGE_SIZE = 200;

    private final AuditEntries entries;
    private final AuditChain chain;
    private final UserDirectory userDirectory;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    AuditLogService(
            AuditEntries entries,
            AuditChain chain,
            UserDirectory userDirectory,
            ApplicationEventPublisher events,
            Clock clock) {
        this.entries = entries;
        this.chain = chain;
        this.userDirectory = userDirectory;
        this.events = events;
        this.clock = clock;
    }

    /** Une page du journal et les pseudonymes des personnes citées (acteurs et comptes ciblés). */
    public record AuditLogPage(
            List<AuditEntry> entries, Map<UUID, String> displayNames, int page, int size, long totalCount) {}

    @Transactional(readOnly = true)
    public AuditLogPage search(AuditSearchCriteria criteria, int page, int size) {
        int boundedSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
        int boundedPage = Math.max(page, 0);
        AuditPage result = entries.search(criteria, boundedPage, boundedSize);
        return new AuditLogPage(
                result.entries(), displayNamesOf(result.entries()), boundedPage, boundedSize, result.totalCount());
    }

    private Map<UUID, String> displayNamesOf(List<AuditEntry> page) {
        Set<UUID> people = new HashSet<>();
        for (AuditEntry entry : page) {
            if (entry.actorId() != null) {
                people.add(entry.actorId());
            }
            if (AuditableAction.USER_TARGET.equals(entry.targetType()) && entry.targetId() != null) {
                people.add(UUID.fromString(entry.targetId()));
            }
        }
        return people.isEmpty() ? Map.of() : userDirectory.displayNames(people);
    }

    /** Résultat de la vérification, avec sa date. */
    public record Verification(AuditChainVerifier.Result result, Instant verifiedAt) {}

    /** Recalcule toute la chaîne ; la vérification est elle-même inscrite au journal. */
    @Transactional
    public Verification verify(UUID adminId, Set<String> adminRoles) {
        AuditChainVerifier verifier = new AuditChainVerifier(chain);
        entries.forEachInChainOrder(verifier::accept);
        AuditChainVerifier.Result result = verifier.result();
        events.publishEvent(new AuditableAction(
                adminId,
                adminRoles,
                AuditAction.AUDIT_VERIFIED,
                null,
                null,
                Map.of(
                        "isIntact", String.valueOf(result.isIntact()),
                        "checkedCount", String.valueOf(result.checkedCount()))));
        return new Verification(result, clock.instant());
    }
}
