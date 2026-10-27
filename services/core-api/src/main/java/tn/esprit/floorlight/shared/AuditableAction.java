package tn.esprit.floorlight.shared;

import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Opération importante à inscrire au journal d'audit (SEC-07). Le module qui agit publie cet
 * événement ; le module {@code audit} l'écrit dans la même transaction (ADR-005 §5).
 *
 * @param actorId utilisateur qui agit, {@code null} pour un visiteur anonyme
 * @param actorRoles rôles de l'acteur au moment de l'action
 * @param details informations utiles, <strong>sans aucune donnée personnelle</strong> (ni e-mail ni nom)
 */
public record AuditableAction(
        UUID actorId,
        Set<String> actorRoles,
        AuditAction action,
        String targetType,
        String targetId,
        Map<String, String> details) {

    public static final String USER_TARGET = "USER";

    public AuditableAction {
        Objects.requireNonNull(action, "action");
        actorRoles = Set.copyOf(actorRoles);
        details = Map.copyOf(details);
    }

    /** Action d'un utilisateur sur son propre compte. */
    public static AuditableAction onOwnAccount(
            UUID userId, Set<String> roles, AuditAction action, Map<String, String> details) {
        return new AuditableAction(userId, roles, action, USER_TARGET, userId.toString(), details);
    }
}
