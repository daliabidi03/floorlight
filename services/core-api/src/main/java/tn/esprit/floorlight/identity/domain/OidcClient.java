package tn.esprit.floorlight.identity.domain;

import java.util.Set;

/** Ce que core-api demande à un fournisseur OpenID Connect (ADR-051 D1). */
public interface OidcClient {

    /** Les fournisseurs dont les clés sont présentes dans l'environnement. */
    Set<OidcProvider> configured();

    /** L'adresse où envoyer le navigateur : flux code, PKCE (S256), {@code state} et {@code nonce}. */
    String authorizationUrl(OidcProvider provider, String state, String nonce, String codeChallenge);

    /**
     * Échange le code contre les jetons, puis vérifie le jeton d'identité : signature, émetteur,
     * audience, expiration et {@code nonce}.
     *
     * @throws OidcFailure si l'échange ou une vérification échoue
     */
    OidcIdentity identify(OidcProvider provider, String code, String codeVerifier, String nonce);

    class OidcFailure extends RuntimeException {

        public OidcFailure(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
