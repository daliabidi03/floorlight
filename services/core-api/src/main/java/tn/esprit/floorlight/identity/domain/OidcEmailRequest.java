package tn.esprit.floorlight.identity.domain;

import java.time.Duration;
import java.time.Instant;

/**
 * Une identité de fournisseur arrivée sans adresse (EXT-95) : elle attend que la personne en saisisse
 * une. Seule l'empreinte du jeton est gardée ; 30 minutes, une seule utilisation.
 */
public record OidcEmailRequest(
        String tokenHash, OidcProvider provider, String subject, String displayName, Instant expiresAt) {

    public static final Duration LIFETIME = Duration.ofMinutes(30);

    @Override
    public String toString() {
        return "OidcEmailRequest[" + provider + ", masquée]";
    }
}
