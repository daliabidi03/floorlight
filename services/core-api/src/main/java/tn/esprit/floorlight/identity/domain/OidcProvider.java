package tn.esprit.floorlight.identity.domain;

import java.util.Arrays;
import java.util.Optional;

/**
 * Les fournisseurs d'identité OpenID Connect (EXT-50, EXT-51, ADR-051). Un fournisseur sans clés
 * dans l'environnement n'existe pas pour l'écran.
 *
 * <p>« Fait foi pour l'adresse » : le fournisseur dit, dans {@code email_verified}, si l'adresse a
 * été vérifiée. Microsoft ne le garantit pas : son adresse n'est jamais tenue pour vérifiée.
 */
public enum OidcProvider {
    GOOGLE("google", "Google", true),
    MICROSOFT("microsoft", "Microsoft", false),
    APPLE("apple", "Apple", true),
    /** Le faux fournisseur local (infra/oidc-fake) : jamais présenté comme un vrai fournisseur. */
    TEST("test", "Fournisseur de test", true);

    private final String code;
    private final String label;
    private final boolean trustsEmailVerification;

    OidcProvider(String code, String label, boolean trustsEmailVerification) {
        this.code = code;
        this.label = label;
        this.trustsEmailVerification = trustsEmailVerification;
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

    public static Optional<OidcProvider> fromCode(String code) {
        return Arrays.stream(values())
                .filter(provider -> provider.code.equals(code))
                .findFirst();
    }
}
