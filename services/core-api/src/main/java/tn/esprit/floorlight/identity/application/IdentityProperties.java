package tn.esprit.floorlight.identity.application;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Duration;
import org.hibernate.validator.constraints.time.DurationMax;
import org.hibernate.validator.constraints.time.DurationMin;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;
import tn.esprit.floorlight.identity.domain.LockoutPolicy;

/**
 * Réglages de l'identité, lus dans {@code floorlight.identity.*} (application.yml).
 *
 * <p>{@code refreshTokenGracePeriod} : délai pendant lequel un jeton de rafraîchissement remplacé,
 * présenté de nouveau, rend la même paire au lieu d'être pris pour une réutilisation (ADR-005 §1).
 * Borné à une minute : une fenêtre plus longue affaiblirait la détection d'un jeton volé.
 */
@Validated
@ConfigurationProperties("floorlight.identity")
public record IdentityProperties(
        @NotNull Duration refreshTokenLifetime,

        @NotNull @DurationMin(seconds = 0) @DurationMax(minutes = 1)
        Duration refreshTokenGracePeriod,

        @Min(1) int maxFailedLogins,
        @NotNull Duration lockDuration,
        @NotBlank String totpIssuer) {

    public LockoutPolicy lockoutPolicy() {
        return new LockoutPolicy(maxFailedLogins, lockDuration);
    }
}
