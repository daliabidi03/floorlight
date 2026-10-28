package tn.esprit.floorlight.trading.domain;

/** Durée de validité (TRD-01, ADR-012 D4) : jusqu'à la clôture de la séance, ou jusqu'à annulation. */
public enum TimeInForce {
    DAY,
    GTC
}
