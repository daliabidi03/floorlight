package tn.esprit.floorlight.notifications.application;

import java.util.Set;
import java.util.UUID;

/** Le compte qui agit, avec ses rôles pour le journal d'audit. */
public record NotificationActor(UUID id, Set<String> roles) {

    public NotificationActor {
        roles = Set.copyOf(roles);
    }
}
