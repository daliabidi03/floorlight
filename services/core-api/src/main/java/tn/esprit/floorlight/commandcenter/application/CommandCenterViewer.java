package tn.esprit.floorlight.commandcenter.application;

import java.util.Set;
import java.util.UUID;
import tn.esprit.floorlight.commandcenter.domain.RelayedReadings.UserToken;

/** Qui lit le Command Center : son compte, ses rôles, ses permissions et son jeton. */
public record CommandCenterViewer(UUID id, Set<String> roles, Set<String> permissions, UserToken token) {

    public CommandCenterViewer {
        roles = Set.copyOf(roles);
        permissions = Set.copyOf(permissions);
    }

    boolean can(String permission) {
        return permissions.contains(permission);
    }

    boolean canAny(String... permissions) {
        for (String permission : permissions) {
            if (can(permission)) {
                return true;
            }
        }
        return false;
    }
}
