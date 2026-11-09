package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Les comptes non supprimés et leurs rôles, lus sans déchiffrer d'adresse e-mail (EXT-48). */
public interface RosterEntries {

    List<RosterEntry> findAll();

    record RosterEntry(
            UUID id,
            String displayName,
            AccountType accountType,
            List<String> roles,
            AccountStatus status,
            boolean isDemo,
            Instant lastLoginAt) {

        public RosterEntry {
            roles = List.copyOf(roles);
        }
    }
}
