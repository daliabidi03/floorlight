package tn.esprit.floorlight.audit.infrastructure;

import java.util.Base64;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tn.esprit.floorlight.audit.domain.AuditChain;

/** Construit la chaîne d'audit avec sa clé secrète, lue dans {@code AUDIT_CHAIN_KEY}. */
@Configuration
class AuditChainConfiguration {

    @Bean
    AuditChain auditChain(AuditProperties properties) {
        return new AuditChain(Base64.getDecoder().decode(properties.auditChainKey()));
    }
}
