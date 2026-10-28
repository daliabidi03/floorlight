package tn.esprit.floorlight.trading.application;

import java.util.Set;
import java.util.UUID;

/** Utilisateur connecté qui passe ou suit ses ordres ; ses rôles vont au journal d'audit. */
public record OrderOwner(UUID id, Set<String> roles) {

    public OrderOwner {
        roles = Set.copyOf(roles);
    }
}
