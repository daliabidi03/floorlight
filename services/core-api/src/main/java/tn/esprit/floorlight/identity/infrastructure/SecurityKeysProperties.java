package tn.esprit.floorlight.identity.infrastructure;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Clés de l'identité, lues dans les variables d'environnement générées par {@code task env}
 * (ADR-005 §3). core-api refuse de démarrer si l'une d'elles manque.
 */
@Validated
@ConfigurationProperties("floorlight.security")
public record SecurityKeysProperties(
        @NotBlank(message = "EMAIL_LOOKUP_KEY est obligatoire (task env)")
        String emailLookupKey,

        @Valid @NotNull Jwt jwt) {

    /** Jeton d'accès : paire de clés EC P-256 encodées en Base64 (PKCS#8 et X.509). */
    public record Jwt(
            @NotBlank(message = "JWT_SIGNING_KEY est obligatoire (task env)")
            String signingKey,

            @NotBlank(message = "JWT_PUBLIC_KEY est obligatoire (task env)")
            String publicKey,

            @NotBlank String issuer,
            @NotBlank String audience,
            @NotNull Duration accessTokenLifetime) {}
}
