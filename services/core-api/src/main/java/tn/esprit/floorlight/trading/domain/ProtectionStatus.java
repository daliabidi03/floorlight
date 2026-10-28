package tn.esprit.floorlight.trading.domain;

/**
 * Vie d'une protection : en attente de la position (posée avec un ordre d'achat pas encore
 * exécuté), active, déclenchée (l'ordre de vente est parti) ou retirée.
 */
public enum ProtectionStatus {
    WAITING_FOR_POSITION,
    ACTIVE,
    TRIGGERED,
    CANCELLED;

    public boolean isLive() {
        return this == WAITING_FOR_POSITION || this == ACTIVE;
    }
}
