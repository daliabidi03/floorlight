package tn.esprit.floorlight.identity.application;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;
import tn.esprit.floorlight.identity.domain.LockoutPolicy;

/** Réglages de l'identité, lus dans {@code floorlight.identity.*} (application.yml). */
@Validated
@ConfigurationProperties("floorlight.identity")
public record IdentityProperties(
        @NotNull Duration refreshTokenLifetime,
        @Min(1) int maxFailedLogins,
        @NotNull Duration lockDuration,
        @NotBlank String totpIssuer) {

    public LockoutPolicy lockoutPolicy() {
        return new LockoutPolicy(maxFailedLogins, lockDuration);
    }
}
