package tn.esprit.floorlight.identity.domain;

/**
 * Écrans qui proposent des vues enregistrées (ADR-022 D11), et la permission qui ouvre chacun : on
 * n'enregistre la vue que d'un écran que l'on peut consulter.
 */
public enum SavedViewScreen {
    ADMIN_USERS("user:read"),
    ADMIN_AUDIT("audit:read"),
    ADMIN_INSTRUMENTS("market_data:manage");

    private final String permission;

    SavedViewScreen(String permission) {
        this.permission = permission;
    }

    public String permission() {
        return permission;
    }
}
