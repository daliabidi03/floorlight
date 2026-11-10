package tn.esprit.floorlight.notifications.domain;

/** Envoie une notification par e-mail, quand son destinataire l'a choisi (ADR-052 D3). */
public interface NotificationMailer {

    void send(String email, String displayName, Notification notification);
}
