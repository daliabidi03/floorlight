package tn.esprit.floorlight.identity.domain;

import tn.esprit.floorlight.shared.SortDirection;

/** Tri de la liste des comptes (écran « Utilisateurs et rôles », ADR-022 D11). */
public record UserSort(Field field, SortDirection direction) {

    /** Les comptes les plus récents d'abord : l'ordre par défaut de l'écran. */
    public static final UserSort NEWEST_FIRST = new UserSort(Field.CREATED, SortDirection.DESC);

    public enum Field {
        DISPLAY_NAME,
        LAST_LOGIN,
        CREATED
    }
}
