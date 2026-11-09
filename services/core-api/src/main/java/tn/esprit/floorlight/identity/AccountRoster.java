package tn.esprit.floorlight.identity;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * API publique du module Identité pour le suivi des joueurs (EXT-48) : chaque compte non supprimé,
 * clients et collaborateurs, avec ses rôles, sans aucune adresse e-mail.
 */
public interface AccountRoster {

    List<RosterAccount> all();

    /**
     * @param accountType {@code CLIENT} ou {@code COLLABORATOR}
     * @param roles codes des rôles, triés ({@code ADMIN}, {@code TRADER}…)
     * @param status {@code ACTIVE}, {@code DISABLED}, {@code PENDING_VERIFICATION}…
     * @param lastLoginAt nul si le compte ne s'est jamais connecté
     */
    record RosterAccount(
            UUID id,
            String displayName,
            String accountType,
            List<String> roles,
            String status,
            boolean isDemo,
            Instant lastLoginAt) {

        public RosterAccount {
            roles = List.copyOf(roles);
        }
    }
}
