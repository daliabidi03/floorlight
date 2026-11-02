package tn.esprit.floorlight.audit.application;

import java.text.Normalizer;
import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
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
import tn.esprit.floorlight.audit.domain.AuditSearchCriteria.TextSearch;
import tn.esprit.floorlight.identity.UserDirectory;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.SortDirection;

/** Consultation et vérification du journal d'audit par l'administrateur (SEC-07, EXT-07). */
@Service
public class AuditLogService {

    public static final int MAX_PAGE_SIZE = 200;
    /** Un export garde une taille raisonnable pour un tableur et pour la mémoire du service. */
    public static final int MAX_EXPORTED_ENTRIES = 10_000;
    /** Un texte qui répond à plus de pseudonymes est trop vague pour un acteur précis. */
    static final int MAX_MATCHED_ACTORS = 200;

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
    public AuditLogPage search(AuditSearchCriteria criteria, SortDirection direction, int page, int size) {
        int boundedSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
        int boundedPage = Math.max(page, 0);
        AuditPage result = entries.search(criteria, direction.isAscending(), boundedPage, boundedSize);
        return new AuditLogPage(
                result.entries(), displayNamesOf(result.entries()), boundedPage, boundedSize, result.totalCount());
    }

    /**
     * Export CSV des lignes filtrées (ADR-022 D11), {@value #MAX_EXPORTED_ENTRIES} au plus. Exporter
     * le journal est une action d'administration : elle y est inscrite, avec le nombre de lignes.
     */
    @Transactional
    public AuditLogPage export(
            UUID adminId, Set<String> adminRoles, AuditSearchCriteria criteria, SortDirection direction) {
        AuditPage result = entries.search(criteria, direction.isAscending(), 0, MAX_EXPORTED_ENTRIES);
        Map<String, String> details = new LinkedHashMap<>();
        if (!criteria.actions().isEmpty()) {
            details.put("actions", String.join(",", criteria.actions()));
        }
        details.put("rows", String.valueOf(result.entries().size()));
        details.put("total", String.valueOf(result.totalCount()));
        events.publishEvent(
                new AuditableAction(adminId, adminRoles, AuditAction.AUDIT_LOG_EXPORTED, null, null, details));
        return new AuditLogPage(
                result.entries(), displayNamesOf(result.entries()), 0, MAX_EXPORTED_ENTRIES, result.totalCount());
    }

    /**
     * Le texte d'une recherche globale (ADR-022 D11), résolu en actions (libellé ou code, sans casse
     * ni accents) et en acteurs (pseudonyme) ; rien pour une saisie vide.
     */
    public TextSearch textSearchOf(String query) {
        if (query == null || query.isBlank()) {
            return null;
        }
        String text = query.strip();
        String folded = folded(text);
        List<String> actions = Arrays.stream(AuditAction.values())
                .filter(action -> folded(action.label()).contains(folded)
                        || folded(action.name()).contains(folded))
                .map(AuditAction::name)
                .toList();
        Set<UUID> actors = userDirectory.idsByDisplayNameFragment(text, MAX_MATCHED_ACTORS);
        return new TextSearch(text, actions, actors);
    }

    private static String folded(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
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
