package tn.esprit.floorlight.admin.domain;

/**
 * Quels clients compter : les vrais, ceux de démonstration (ADR-017), les comptes des parcours
 * automatiques (AUD-28), ou tous. Un compte de parcours n'est jamais un « client réel ».
 */
public enum ClientPopulation {
    ALL,
    REAL,
    DEMO,
    TEST;

    public boolean includes(boolean isDemo, boolean isTestAccount) {
        return switch (this) {
            case ALL -> true;
            case REAL -> !isDemo && !isTestAccount;
            case DEMO -> isDemo;
            case TEST -> isTestAccount;
        };
    }

    /** Filtre des lectures SQL sur {@code is_demo} : {@code null} pour ne pas filtrer. */
    public Boolean demoFilter() {
        return switch (this) {
            case ALL -> null;
            case REAL, TEST -> Boolean.FALSE;
            case DEMO -> Boolean.TRUE;
        };
    }

    /** Filtre des lectures SQL sur {@code is_test_account} : {@code null} pour ne pas filtrer. */
    public Boolean testFilter() {
        return switch (this) {
            case ALL, DEMO -> null;
            case REAL -> Boolean.FALSE;
            case TEST -> Boolean.TRUE;
        };
    }
}
