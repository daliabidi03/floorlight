package tn.esprit.floorlight.trading.domain;

/** Pourquoi le modèle d'exécution laisse un ordre en attente. */
public enum WaitReason {
    MARKET_CLOSED,
    STOP_NOT_TRIGGERED,
    LIMIT_NOT_REACHED
}
