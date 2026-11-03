package tn.esprit.floorlight.challenges.application;

import java.util.Set;
import java.util.UUID;

/** Qui agit dans l'Arène, et avec quels rôles (journal d'audit). */
public record ArenaUser(UUID id, Set<String> roles) {

    public ArenaUser {
        roles = Set.copyOf(roles);
    }
}
