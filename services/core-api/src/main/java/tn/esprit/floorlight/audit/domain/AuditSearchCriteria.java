package tn.esprit.floorlight.audit.domain;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

/**
 * Filtres de l'écran « Journal d'audit » ; un filtre {@code null} ou vide est ignoré. Plusieurs
 * actions se combinent par « ou » (l'historique des paramètres de simulation en lit trois).
 */
public record AuditSearchCriteria(
        List<String> actions,
        UUID actorId,
        String targetType,
        String targetId,
        Instant from,
        Instant to,
        TextSearch text) {

    public AuditSearchCriteria {
        actions = actions == null ? List.of() : List.copyOf(actions);
    }

    public AuditSearchCriteria(
            List<String> actions, UUID actorId, String targetType, String targetId, Instant from, Instant to) {
        this(actions, actorId, targetType, targetId, from, to, null);
    }

    /**
     * Recherche globale (ADR-022 D11) : une ligne répond si ses détails ou sa cible contiennent le
     * texte, si c'est sa corrélation, ou si son action ou son acteur (pseudonyme) y répond, ces deux
     * derniers résolus avant la requête.
     */
    public record TextSearch(String text, List<String> actions, Set<UUID> actorIds) {

        public TextSearch {
            actions = List.copyOf(actions);
            actorIds = Set.copyOf(actorIds);
        }
    }
}
