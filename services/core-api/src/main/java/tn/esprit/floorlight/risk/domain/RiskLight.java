package tn.esprit.floorlight.risk.domain;

/** Feu de risque d'un ordre envisagé (RSK-01, F-RSK-11) : jamais la couleur seule à l'écran. */
public enum RiskLight {
    /** Score sous 60 : loin des limites. */
    GREEN,
    /** Score de 60 à 99 : une limite approche. */
    ORANGE,
    /** Score de 100 : une limite est atteinte ou dépassée, ou l'ordre est bloqué. */
    RED
}
