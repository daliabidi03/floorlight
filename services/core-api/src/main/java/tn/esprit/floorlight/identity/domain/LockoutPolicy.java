package tn.esprit.floorlight.identity.domain;

import java.time.Duration;

/** Verrouillage après des échecs de connexion consécutifs (SEC-01, ADR-005 §2). */
public record LockoutPolicy(int maxFailedAttempts, Duration lockDuration) {

    public static final LockoutPolicy DEFAULT = new LockoutPolicy(5, Duration.ofMinutes(15));

    public LockoutPolicy {
        if (maxFailedAttempts < 1 || lockDuration.isNegative() || lockDuration.isZero()) {
            throw new IllegalArgumentException("Politique de verrouillage invalide");
        }
    }
}
