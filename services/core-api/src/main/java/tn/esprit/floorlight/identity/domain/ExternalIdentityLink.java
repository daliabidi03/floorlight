package tn.esprit.floorlight.identity.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Un compte relié à une identité d'un fournisseur (ADR-051 D2). En attente tant que le titulaire
 * n'a pas confirmé la liaison par le lien reçu à l'adresse de son compte.
 *
 * @param confirmationTokenHash empreinte du jeton de confirmation ; nulle une fois confirmée
 */
public record ExternalIdentityLink(
        UUID id,
        UUID userId,
        OidcProvider provider,
        String subject,
        String emailHint,
        Status status,
        String confirmationTokenHash,
        Instant createdAt,
        Instant confirmedAt) {

    public enum Status {
        PENDING,
        ACTIVE
    }

    public boolean isActive() {
        return status == Status.ACTIVE;
    }

    /** « j***@exemple.test » : assez pour reconnaître l'adresse, pas pour la lire en entier. */
    public static String hintOf(String email) {
        if (email == null || email.isBlank()) {
            return "";
        }
        int at = email.indexOf('@');
        if (at <= 0) {
            return "***";
        }
        return email.charAt(0) + "***" + email.substring(at);
    }
}
