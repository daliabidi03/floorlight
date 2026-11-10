package tn.esprit.floorlight.notifications.application;

import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import tn.esprit.floorlight.identity.MailContacts;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationMailer;
import tn.esprit.floorlight.notifications.domain.NotificationPusher;
import tn.esprit.floorlight.notifications.domain.Notifications;

/**
 * Après la validation d'une notification : poussée au navigateur avec le nouveau nombre de non lues,
 * puis envoyée par e-mail si son destinataire l'a choisi. Un échec d'envoi est journalisé, la
 * notification reste dans la cloche.
 */
@Component
class NotificationDispatch {

    private static final Logger LOGGER = LoggerFactory.getLogger(NotificationDispatch.class);

    private final Notifications notifications;
    private final NotificationPusher pusher;
    private final NotificationMailer mailer;
    private final MailContacts contacts;

    NotificationDispatch(
            Notifications notifications, NotificationPusher pusher, NotificationMailer mailer, MailContacts contacts) {
        this.notifications = notifications;
        this.pusher = pusher;
        this.mailer = mailer;
        this.contacts = contacts;
    }

    /** Une annonce : les nombres de non lues de tous les destinataires sont lus en une fois. */
    @TransactionalEventListener(fallbackExecution = true)
    void onStoredBatch(NotificationsStored stored) {
        try {
            Map<UUID, Long> unread = notifications.unreadCounts(
                    stored.notifications().stream().map(Notification::userId).toList());
            for (Notification notification : stored.notifications()) {
                pusher.push(notification, unread.getOrDefault(notification.userId(), 0L));
                if (stored.mailedUserIds().contains(notification.userId())) {
                    contacts.contactOf(notification.userId())
                            .ifPresent(contact -> mailer.send(contact.email(), contact.displayName(), notification));
                }
            }
        } catch (RuntimeException error) {
            // Les notifications sont écrites : elles se liront à la prochaine ouverture de la cloche
            LOGGER.error(
                    "{} notifications écrites mais pas toutes poussées ou envoyées : {}",
                    stored.notifications().size(),
                    error.getClass().getSimpleName());
        }
    }

    @TransactionalEventListener(fallbackExecution = true)
    void onStored(NotificationStored stored) {
        Notification notification = stored.notification();
        try {
            pusher.push(notification, notifications.unreadCount(notification.userId()));
            if (stored.isMailed()) {
                contacts.contactOf(notification.userId())
                        .ifPresent(contact -> mailer.send(contact.email(), contact.displayName(), notification));
            }
        } catch (RuntimeException error) {
            // La notification est écrite : elle se lira à la prochaine ouverture de la cloche
            LOGGER.error(
                    "notification {} écrite mais non poussée ou non envoyée : {}",
                    notification.id(),
                    error.getClass().getSimpleName());
        }
    }
}
