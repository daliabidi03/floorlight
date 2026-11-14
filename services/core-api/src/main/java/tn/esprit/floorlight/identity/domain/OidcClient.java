package tn.esprit.floorlight.identity.domain;

import java.util.Set;

/** Ce que core-api demande à un fournisseur OpenID Connect (ADR-051 D1). */
public interface OidcClient {

    /** Les fournisseurs dont les clés sont présentes dans l'environnement. */
    Set<OidcProvider> configured();

    /** L'adresse où envoyer le navigateur : flux code, PKCE (S256), {@code state} et {@code nonce}. */
    default String authorizationUrl(OidcProvider provider, String state, String nonce, String codeChallenge) {
        return authorizationUrl(provider, state, nonce, codeChallenge, null);
    }

    /**
     * Même chose, avec l'adresse publique d'où la connexion est partie ({@code redirectBaseFor}) :
     * le fournisseur y renverra le navigateur. Nulle : l'adresse par défaut.
     */
    String authorizationUrl(
            OidcProvider provider, String state, String nonce, String codeChallenge, String redirectBase);

    /**
     * L'adresse publique de Floorlight qu'un navigateur venu de {@code origin} doit retrouver au
     * retour (le site local ou son tunnel, ADR-075) ; une origine inconnue donne l'adresse par défaut.
     */
    String redirectBaseFor(String origin);

    /**
     * Échange le code contre les jetons, puis vérifie le jeton d'identité : signature, émetteur,
     * audience, expiration et {@code nonce}.
     *
     * @throws OidcFailure si l'échange ou une vérification échoue
     */
    default OidcIdentity identify(OidcProvider provider, String code, String codeVerifier, String nonce) {
        return identify(provider, code, codeVerifier, nonce, null);
    }

    /** Même chose, avec l'adresse de retour utilisée au départ : le fournisseur exige la même. */
    OidcIdentity identify(OidcProvider provider, String code, String codeVerifier, String nonce, String redirectBase);

    class OidcFailure extends RuntimeException {

        public OidcFailure(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
