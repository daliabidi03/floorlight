package tn.esprit.floorlight.audit.infrastructure;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Clé HMAC de la chaîne d'audit (Base64, 32 octets), gardée hors de la base (ADR-005 §5). */
@Validated
@ConfigurationProperties("floorlight.security")
public record AuditProperties(
        @NotBlank(message = "AUDIT_CHAIN_KEY est obligatoire (task env)")
        String auditChainKey) {}
