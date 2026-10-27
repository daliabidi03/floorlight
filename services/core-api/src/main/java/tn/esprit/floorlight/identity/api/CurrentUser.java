package tn.esprit.floorlight.identity.api;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.oauth2.jwt.Jwt;
import tn.esprit.floorlight.identity.application.Actor;

/** Lecture de l'utilisateur connecté dans son jeton d'accès, déjà vérifié par Spring Security. */
final class CurrentUser {

    private CurrentUser() {}

    static UUID idOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    static Actor actorOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new Actor(idOf(jwt), roles == null ? Set.of() : Set.copyOf(roles));
    }
}
