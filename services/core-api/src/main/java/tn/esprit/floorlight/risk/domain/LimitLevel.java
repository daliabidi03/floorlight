package tn.esprit.floorlight.risk.domain;

/** Le seuil qu'une part franchit (ADR-012 D21) : franchir, c'est aller strictement au-delà. */
public enum LimitLevel {
    /** Sous tous les seuils de la limite. */
    BELOW,
    /** Au-delà du seuil d'avertissement : le feu passe à l'orange, l'ordre reste possible. */
    WARNING,
    /** Au-delà du seuil de blocage : un ordre qui alourdit encore la part est refusé. */
    BLOCKING
}
