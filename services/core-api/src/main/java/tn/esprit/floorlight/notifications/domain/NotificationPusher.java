package tn.esprit.floorlight.notifications.domain;

/** Pousse une notification au navigateur de son destinataire, en temps réel. */
public interface NotificationPusher {

    void push(Notification notification, long unreadCount);
}
