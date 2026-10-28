package tn.esprit.floorlight.risk.domain;

/** Ce qui a fait dépasser la limite, au moment où l'alerte s'est ouverte (RSK-04). */
public enum AlertCause {
    /** Une exécution : à la main, ordre en attente ou protection. */
    AFTER_TRADE,
    /** Le seul mouvement des cours, sans ordre. */
    MARKET_MOVE,
    /** Une limite abaissée par le propriétaire. */
    LIMIT_CHANGE
}
