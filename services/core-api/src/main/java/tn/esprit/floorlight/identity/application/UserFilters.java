package tn.esprit.floorlight.identity.application;

import java.util.LinkedHashMap;
import java.util.Map;
import tn.esprit.floorlight.identity.domain.AccountStatus;
import tn.esprit.floorlight.identity.domain.AccountType;
import tn.esprit.floorlight.identity.domain.Role;

/**
 * Filtres de l'écran « Utilisateurs et rôles » (ADM-01) ; un filtre {@code null} est ignoré. Le
 * texte est une partie du pseudonyme, ou une adresse e-mail complète.
 */
public record UserFilters(String query, AccountType accountType, Role role, AccountStatus status) {

    /**
     * Les filtres choisis, pour le journal d'audit d'un export. Le texte n'y figure jamais : il peut
     * être une adresse e-mail, donnée personnelle qui n'a pas sa place dans le journal.
     */
    Map<String, String> describedForAudit() {
        Map<String, String> described = new LinkedHashMap<>();
        if (query != null && !query.isBlank()) {
            described.put("text", "oui");
        }
        if (accountType != null) {
            described.put("accountType", accountType.name());
        }
        if (role != null) {
            described.put("role", role.name());
        }
        if (status != null) {
            described.put("status", status.name());
        }
        return described;
    }
}
