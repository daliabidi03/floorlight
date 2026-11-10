package tn.esprit.floorlight.identity;

import java.time.Instant;
import java.util.UUID;

/**
 * Un fait de sécurité du compte (EXT-53) : nouvelle connexion, double authentification activée ou
 * désactivée. L'e-mail d'alerte part déjà (ADR-051 D6) ; cet événement en fait aussi une notification.
 *
 * @param detail l'appareil d'une nouvelle connexion (« Firefox sur Windows ») ; nul sinon
 */
public record SecurityNotice(UUID userId, Kind kind, String detail, Instant at) {

    public enum Kind {
        NEW_LOGIN,
        TOTP_ENABLED,
        TOTP_DISABLED
    }
}
