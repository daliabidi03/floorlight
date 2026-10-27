package tn.esprit.floorlight.audit.domain;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/**
 * Ligne du journal d'audit (SEC-07). {@code hash} scelle le contenu de la ligne et l'empreinte de la
 * ligne précédente : c'est ce qui forme la chaîne (ADR-005 §5).
 *
 * @param id numéro dans la chaîne, attribué par la base ({@code null} avant l'enregistrement)
 * @param actorRoles rôles de l'acteur, triés et séparés par des virgules
 * @param details informations sans donnée personnelle (valeurs texte)
 */
public record AuditEntry(
        Long id,
        Instant occurredAt,
        UUID actorId,
        String actorRoles,
        String action,
        String targetType,
        String targetId,
        Map<String, String> details,
        String correlationId,
        String previousHash,
        String hash) {

    public AuditEntry {
        Objects.requireNonNull(occurredAt, "occurredAt");
        Objects.requireNonNull(action, "action");
        // PostgreSQL garde les microsecondes : on tronque avant de sceller pour relire exactement la même valeur
        occurredAt = occurredAt.truncatedTo(ChronoUnit.MICROS);
        actorRoles = actorRoles == null ? "" : actorRoles;
        details = Map.copyOf(details);
    }

    /** Même ligne, accrochée à la chaîne par ces deux empreintes. */
    public AuditEntry withChain(String newPreviousHash, String newHash) {
        return new AuditEntry(
                id,
                occurredAt,
                actorId,
                actorRoles,
                action,
                targetType,
                targetId,
                details,
                correlationId,
                newPreviousHash,
                newHash);
    }
}
