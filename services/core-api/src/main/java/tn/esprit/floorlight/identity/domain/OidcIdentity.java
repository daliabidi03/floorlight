package tn.esprit.floorlight.identity.domain;

/**
 * L'identité lue dans un jeton d'identité vérifié (signature, émetteur, audience, expiration, nonce).
 *
 * @param email nulle si le fournisseur ne la donne pas
 * @param isEmailVerified vrai seulement si le fournisseur fait foi pour l'adresse et la dit vérifiée
 */
public record OidcIdentity(OidcProvider provider, String subject, String email, boolean isEmailVerified, String name) {

    @Override
    public String toString() {
        return "OidcIdentity[" + provider + ", masquée]";
    }
}
