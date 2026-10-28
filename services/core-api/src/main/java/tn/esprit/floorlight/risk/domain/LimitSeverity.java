package tn.esprit.floorlight.risk.domain;

/** Ce que fait une limite franchie : bloquer l'ordre, ou seulement prévenir. */
public enum LimitSeverity {
    BLOCK,
    WARN
}
