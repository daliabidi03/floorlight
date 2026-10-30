package tn.esprit.floorlight.admin.domain;

/** État d'une source de données vu par la supervision (ADM-12). */
public enum SourceState {
    /** Elle répond. */
    OK,
    /** Elle répond en partie, ou la plateforme s'en passe (prix simulés à la place, flux en échec). */
    DEGRADED,
    /** Son processus ne donne plus signe de vie. */
    SILENT
}
