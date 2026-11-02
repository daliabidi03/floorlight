package tn.esprit.floorlight.shared;

/** Sens d'un tri demandé par un écran : croissant ou décroissant. */
public enum SortDirection {
    ASC,
    DESC;

    public boolean isAscending() {
        return this == ASC;
    }
}
