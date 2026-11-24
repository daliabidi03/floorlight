package tn.esprit.floorlight.notifications.domain;

/** Les types de notification, chacun réglable dans le profil (EXT-53, EXT-54). */
public enum NotificationType {
    ORDER_EXECUTED("Ordre exécuté"),
    ORDER_REJECTED("Ordre rejeté"),
    ORDER_SUSPENDED("Ordre suspendu"),
    STOP_TRIGGERED("Stop déclenché"),
    PRICE_ALERT("Alerte de prix"),
    JOB_FINISHED("Calcul terminé"),
    GAME_LEVEL("Salle des jeux"),
    COMPETITION_RESULT("Résultat de concours"),
    SECURITY("Sécurité du compte"),
    ANNOUNCEMENT("Annonce");

    private final String label;

    NotificationType(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
