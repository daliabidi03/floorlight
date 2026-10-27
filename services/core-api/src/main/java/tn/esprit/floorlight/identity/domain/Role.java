package tn.esprit.floorlight.identity.domain;

/**
 * Rôles de la plateforme (SEC-02). Les permissions de chaque rôle sont dans la base (tables
 * {@code roles} et {@code role_permissions}, ADR-005 §4).
 */
public enum Role {
    ADMIN(true),
    INSTRUCTOR(true),
    ANALYST(false),
    TRADER(false);

    private final boolean isReservedForCollaborators;

    Role(boolean isReservedForCollaborators) {
        this.isReservedForCollaborators = isReservedForCollaborators;
    }

    /** ADMIN et INSTRUCTOR ne peuvent être attribués qu'à un collaborateur (CTX-01). */
    public boolean isReservedForCollaborators() {
        return isReservedForCollaborators;
    }
}
