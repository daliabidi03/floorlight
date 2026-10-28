package tn.esprit.floorlight.identity.application;

import java.time.Clock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Efface, chaque minute, les paires de jetons gardées pour la fenêtre de grâce une fois celle-ci
 * passée (ADR-005 §1) : un jeton de session ne reste jamais en base plus longtemps que nécessaire,
 * même chiffré.
 */
@Component
public class IssuedPairPurge {

    private final SessionService sessions;
    private final IdentityProperties properties;
    private final Clock clock;

    IssuedPairPurge(SessionService sessions, IdentityProperties properties, Clock clock) {
        this.sessions = sessions;
        this.properties = properties;
        this.clock = clock;
    }

    @Scheduled(fixedDelayString = "${floorlight.identity.issued-pair-purge-interval:1m}")
    @Transactional
    public void forgetPairsPastTheGracePeriod() {
        sessions.forgetIssuedPairsRotatedBefore(clock.instant().minus(properties.refreshTokenGracePeriod()));
    }
}
