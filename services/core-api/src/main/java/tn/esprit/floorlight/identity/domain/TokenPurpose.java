package tn.esprit.floorlight.identity.domain;

import java.time.Duration;

/** Usage d'un jeton à usage unique envoyé par e-mail, ou du défi de connexion 2FA (ADR-005 §2). */
public enum TokenPurpose {
    EMAIL_VERIFICATION(Duration.ofHours(24)),
    PASSWORD_RESET(Duration.ofMinutes(30)),
    INVITATION(Duration.ofHours(72)),
    /** Étape intermédiaire d'une connexion avec 2FA : mot de passe correct, code TOTP attendu. */
    TOTP_LOGIN(Duration.ofMinutes(5));

    private final Duration lifetime;

    TokenPurpose(Duration lifetime) {
        this.lifetime = lifetime;
    }

    public Duration lifetime() {
        return lifetime;
    }
}
