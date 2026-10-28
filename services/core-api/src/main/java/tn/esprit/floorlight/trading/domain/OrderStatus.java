package tn.esprit.floorlight.trading.domain;

/** Statut d'un ordre (CLAUDE.md §8). Seuls « en attente » et « partiellement exécuté » sont actifs. */
public enum OrderStatus {
    PENDING,
    PARTIALLY_FILLED,
    FILLED,
    CANCELLED,
    REJECTED,
    EXPIRED;

    public boolean isActive() {
        return this == PENDING || this == PARTIALLY_FILLED;
    }
}
