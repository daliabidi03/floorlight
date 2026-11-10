package tn.esprit.floorlight.notifications.api;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;
import tn.esprit.floorlight.notifications.application.NotificationActor;

/** Le compte du jeton : identifiant et rôles, pour les services et le journal d'audit. */
final class Actors {

    private Actors() {}

    static UUID idOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    static NotificationActor of(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new NotificationActor(idOf(jwt), roles == null ? Set.of() : Set.copyOf(roles));
    }
}
