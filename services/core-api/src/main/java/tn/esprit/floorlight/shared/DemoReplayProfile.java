package tn.esprit.floorlight.shared;

/**
 * Profil Spring du rejeu des clients de démonstration (ADR-017, {@code task seed:demo}) : un
 * processus core-api à part, en développement seulement, dont l'horloge et les cours sont ceux de
 * l'instant rejoué. Les composants qui lisent le vrai marché (abonnement Redis, publication des
 * instruments suivis) n'y sont pas démarrés.
 */
public final class DemoReplayProfile {

    public static final String NAME = "demo-replay";

    private DemoReplayProfile() {}
}
