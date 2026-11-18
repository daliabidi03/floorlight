package tn.esprit.floorlight.structuring.application;

import java.util.Set;
import java.util.UUID;

/** Qui agit : son identifiant et ses rôles (pour l'audit). */
public record StructuringActor(UUID id, Set<String> roles) {

    public StructuringActor {
        roles = Set.copyOf(roles);
    }
}
