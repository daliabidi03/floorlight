package tn.esprit.floorlight.identity.application;

import java.util.Set;
import tn.esprit.floorlight.identity.domain.UserAccount;

/** Un compte et ses permissions effectives (union des permissions de ses rôles). */
public record AccountView(UserAccount account, Set<String> permissions) {

    public AccountView {
        permissions = Set.copyOf(permissions);
    }
}
