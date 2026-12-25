package tn.esprit.floorlight.identity.application;

import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Exception à la confirmation d'adresse (SEC-01, EXT-52) : un site sans serveur de messagerie peut,
 * par un réglage explicite et désactivé par défaut, activer les inscriptions sans e-mail et montrer
 * les liens d'invitation à l'administrateur. Dès qu'un vrai serveur SMTP est réglé, la règle
 * normale revient, quel que soit le réglage.
 */
@Component
public class MailDelivery {

    /** Hôtes qui ne livrent rien à l'extérieur : aucun, la machine elle-même ou Mailpit. */
    private static final Set<String> LOCAL_HOSTS = Set.of("", "localhost", "127.0.0.1", "mailpit");

    private final boolean isBypassed;

    MailDelivery(
            @Value("${floorlight.identity.accounts-without-mail:false}") boolean isAllowed,
            @Value("${spring.mail.host:}") String host) {
        this.isBypassed = isAllowed && LOCAL_HOSTS.contains(host.strip());
    }

    /** Vrai : aucun e-mail n'arrive chez son destinataire et l'exception est autorisée. */
    public boolean isBypassed() {
        return isBypassed;
    }
}
