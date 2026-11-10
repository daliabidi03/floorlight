package tn.esprit.floorlight.notifications.domain;

/**
 * Comment un type de notification arrive (EXT-54, ADR-052 D3) : dans la cloche, dans la cloche et par
 * e-mail, ou pas du tout.
 */
public enum DeliveryChannel {
    APP,
    EMAIL,
    OFF;

    public static final DeliveryChannel DEFAULT = APP;

    public boolean isStored() {
        return this != OFF;
    }

    public boolean isMailed() {
        return this == EMAIL;
    }
}
