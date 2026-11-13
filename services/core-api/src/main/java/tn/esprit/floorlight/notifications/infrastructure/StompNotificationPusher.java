package tn.esprit.floorlight.notifications.infrastructure;

import java.time.Instant;
import java.util.UUID;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationPusher;

/** {@code /user/queue/notifications} : seul le destinataire la reçoit, avec son nombre de non lues (EXT-53). */
@Component
class StompNotificationPusher implements NotificationPusher {

    static final String DESTINATION = "/queue/notifications";

    private final SimpMessagingTemplate messaging;

    StompNotificationPusher(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    record NotificationMessage(
            UUID id,
            String type,
            String title,
            String body,
            String link,
            String summary,
            String subjectName,
            Instant createdAt,
            long unreadCount) {}

    @Override
    public void push(Notification notification, long unreadCount) {
        messaging.convertAndSendToUser(
                notification.userId().toString(),
                DESTINATION,
                new NotificationMessage(
                        notification.id(),
                        notification.type().name(),
                        notification.title(),
                        notification.body(),
                        notification.link(),
                        notification.summary(),
                        notification.subjectName(),
                        notification.createdAt(),
                        unreadCount));
    }
}
