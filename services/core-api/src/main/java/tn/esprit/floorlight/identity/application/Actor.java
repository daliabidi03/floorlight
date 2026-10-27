package tn.esprit.floorlight.identity.application;

import java.util.Set;
import java.util.UUID;

/** Identité de l'utilisateur qui agit, telle qu'elle figure dans son jeton d'accès vérifié. */
public record Actor(UUID id, Set<String> roles) {

    public Actor {
        roles = Set.copyOf(roles);
    }
}
