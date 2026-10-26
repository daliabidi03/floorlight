package tn.esprit.salledemarche.admin.application;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Identité de la plateforme, lue dans {@code floorlight.platform.*} (application.yml, variables d'environnement). */
@Validated
@ConfigurationProperties("floorlight.platform")
public record PlatformProperties(
        @NotBlank String name,
        @NotBlank String version,
        @NotBlank String environment) {}
