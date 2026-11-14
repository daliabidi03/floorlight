package tn.esprit.floorlight.identity.domain;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/**
 * Les fournisseurs d'identité (EXT-50, EXT-51, EXT-95, ADR-051, ADR-070).
 *
 * <p>Deux protocoles : OpenID Connect (Google, Microsoft, Apple, le fournisseur de test), où
 * l'identité est un jeton signé et vérifié ; OAuth 2.0 avec lecture du profil (Facebook, X), où
 * l'identité est lue à l'adresse du profil du fournisseur avec le jeton d'accès. Les deux passent
 * par le flux code + PKCE.
 *
 * <p>« Fait foi pour l'adresse » : le fournisseur dit si l'adresse a été vérifiée. Microsoft,
 * Facebook et X ne le garantissent pas : leur adresse n'est jamais tenue pour vérifiée, la personne
 * la confirme par le lien reçu.
 */
public enum OidcProvider {
    GOOGLE("google", "Google", true, Protocol.OPENID_CONNECT),
    MICROSOFT("microsoft", "Microsoft", false, Protocol.OPENID_CONNECT),
    APPLE("apple", "Apple", true, Protocol.OPENID_CONNECT),
    FACEBOOK("facebook", "Facebook", false, Protocol.OAUTH2_PROFILE),
    X("x", "X", false, Protocol.OAUTH2_PROFILE),
    /** Le faux fournisseur local (infra/oidc-fake) : réservé aux tests, jamais montré au public. */
    TEST("test", "Fournisseur de test", true, Protocol.OPENID_CONNECT);

    /** Les boutons toujours visibles, dans cet ordre, activés ou non (EXT-95). */
    public static final List<OidcProvider> ALWAYS_SHOWN = List.of(GOOGLE, MICROSOFT, FACEBOOK, X);

    /** Comment l'identité est obtenue après l'échange du code. */
    public enum Protocol {
        OPENID_CONNECT,
        OAUTH2_PROFILE
    }

    private final String code;
    private final String label;
    private final boolean trustsEmailVerification;
    private final Protocol protocol;

    OidcProvider(String code, String label, boolean trustsEmailVerification, Protocol protocol) {
        this.code = code;
        this.label = label;
        this.trustsEmailVerification = trustsEmailVerification;
        this.protocol = protocol;
    }

    public String code() {
        return code;
    }

    public String label() {
        return label;
    }

    public boolean trustsEmailVerification() {
        return trustsEmailVerification;
    }

    public Protocol protocol() {
        return protocol;
    }

    public static Optional<OidcProvider> fromCode(String code) {
        return Arrays.stream(values())
                .filter(provider -> provider.code.equals(code))
                .findFirst();
    }
}
