package tn.esprit.floorlight.identity;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** API publique du module Identité pour l'administration (ADM-09) : les comptes clients. */
public interface ClientAccounts {

    /** Tous les comptes clients (CTX-01), démonstration comprise, sans aucune adresse e-mail. */
    List<ClientAccount> all();

    /**
     * @param isTestAccount compte d'un parcours automatique (AUD-28)
     * @param status {@code ACTIVE}, {@code DISABLED}, {@code PENDING_VERIFICATION}…
     * @param lastLoginAt nul si le client ne s'est jamais connecté
     */
    record ClientAccount(
            UUID id,
            String displayName,
            boolean isDemo,
            boolean isTestAccount,
            String status,
            Instant createdAt,
            Instant lastLoginAt) {}
}
