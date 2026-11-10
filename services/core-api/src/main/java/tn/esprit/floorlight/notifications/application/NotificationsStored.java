package tn.esprit.floorlight.notifications.application;

import java.util.List;
import java.util.Set;
import java.util.UUID;
import tn.esprit.floorlight.notifications.domain.Notification;

/** Plusieurs notifications écrites d'un coup (une annonce) : à pousser, et à envoyer à ceux qui l'ont choisi. */
record NotificationsStored(List<Notification> notifications, Set<UUID> mailedUserIds) {

    NotificationsStored {
        notifications = List.copyOf(notifications);
        mailedUserIds = Set.copyOf(mailedUserIds);
    }
}
