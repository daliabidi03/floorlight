package tn.esprit.floorlight.identity.domain;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

/**
 * Une connexion ou une liaison commencée chez un fournisseur, gardée 10 minutes et consommée une
 * seule fois au retour (ADR-051 D1). Le vérificateur PKCE n'est pas gardé : il se recalcule depuis
 * le {@code state} et une clé du serveur ({@link #verifierMaterial(String)}).
 *
 * @param stateHash empreinte du {@code state} envoyé au fournisseur
 * @param bindingHash empreinte du cookie posé dans le navigateur qui a commencé la demande
 * @param userId le compte qui demande une liaison depuis son profil ; nul pour une connexion
 */
public record OidcRequest(
        String stateHash,
        OidcProvider provider,
        Intent intent,
        UUID userId,
        String nonce,
        String bindingHash,
        Instant expiresAt,
        String redirectBase) {

    public static final Duration LIFETIME = Duration.ofMinutes(10);

    public enum Intent {
        LOGIN,
        LINK
    }

    /**
     * Ce que le serveur passe dans son HMAC pour obtenir le vérificateur PKCE de ce {@code state} :
     * 64 caractères hexadécimaux, dans l'alphabet de la RFC 7636. Sans la clé, un code volé avec son
     * {@code state} ne s'échange pas.
     */
    public static String verifierMaterial(String state) {
        return "pkce|" + state;
    }

    @Override
    public String toString() {
        return "OidcRequest[" + provider + ", " + intent + ", masquée]";
    }
}
