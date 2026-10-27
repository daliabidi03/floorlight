package tn.esprit.floorlight.shared.infrastructure.security;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Clé AES-256 des champs sensibles, encodée en Base64 (32 octets), lue dans la variable
 * d'environnement {@code FIELD_ENCRYPTION_KEY} générée par {@code task env}. Jamais dans le code.
 */
@Validated
@ConfigurationProperties("floorlight.security")
public record FieldEncryptionProperties(
        @NotBlank(message = "FIELD_ENCRYPTION_KEY est obligatoire (task env)")
        String fieldEncryptionKey) {}
