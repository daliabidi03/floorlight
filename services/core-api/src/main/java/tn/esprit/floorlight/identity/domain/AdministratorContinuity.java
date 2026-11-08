package tn.esprit.floorlight.identity.domain;

import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * La plateforme garde toujours au moins un administrateur actif (EXT-27, ADR-044 D3) : aucune
 * action (désactivation, retrait du rôle, suppression) ne peut retirer le dernier.
 */
public final class AdministratorContinuity {

    private AdministratorContinuity() {}

    /**
     * @param target le compte visé, avant l'action
     * @param activeAdministrators nombre d'administrateurs actifs avant l'action, cible comprise
     */
    public static void requireAnotherActiveAdministrator(UserAccount target, long activeAdministrators) {
        boolean isActiveAdministrator =
                target.status() == AccountStatus.ACTIVE && target.roles().contains(Role.ADMIN);
        if (isActiveAdministrator && activeAdministrators <= 1) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "LAST_ADMIN",
                    "C'est le dernier administrateur actif : nommez-en un autre avant de lui retirer ce rôle.");
        }
    }
}
