package tn.esprit.floorlight.identity.infrastructure;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Adresse publique de l'interface (pour les liens des e-mails) et expéditeur des e-mails.
 * En développement, les e-mails sont capturés par Mailpit (http://localhost:8025).
 */
@Validated
@ConfigurationProperties("floorlight.mail")
public record MailProperties(
        @NotBlank String publicUrl, @NotBlank String from) {}
