package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Un compte client tel que l'administration le liste (ADM-09) : sans adresse e-mail, donc sans
 * rien à déchiffrer.
 *
 * @param lastLoginAt nul si le client ne s'est jamais connecté (les clients de démonstration
 *     agissent par l'API, sans connexion)
 */
public record ClientAccountSummary(
        UUID id,
        String displayName,
        boolean isDemo,
        boolean isTestAccount,
        AccountStatus status,
        Instant createdAt,
        Instant lastLoginAt) {}
