package tn.esprit.floorlight.admin.domain;

/** Quels clients compter : les vrais, ceux de démonstration (ADR-017), ou tous. */
public enum ClientPopulation {
    ALL,
    REAL,
    DEMO;

    public boolean includes(boolean isDemo) {
        return switch (this) {
            case ALL -> true;
            case REAL -> !isDemo;
            case DEMO -> isDemo;
        };
    }

    /** Filtre des lectures SQL : tous ({@code null}), les seuls comptes de démonstration, ou les seuls vrais. */
    public Boolean demoFilter() {
        return switch (this) {
            case ALL -> null;
            case REAL -> Boolean.FALSE;
            case DEMO -> Boolean.TRUE;
        };
    }
}
