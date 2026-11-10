package tn.esprit.floorlight.notifications.application;

import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationType;
import tn.esprit.floorlight.notifications.domain.Notifications;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** La cloche et la page « Toutes les notifications » (EXT-53) : lire, marquer comme lu. */
@Service
public class NotificationInbox {

    /** Le panneau montre les 20 dernières ; la page, 50 par page. */
    public static final int MAX_PAGE_SIZE = 50;

    private final Notifications notifications;
    private final Clock clock;

    NotificationInbox(Notifications notifications, Clock clock) {
        this.notifications = notifications;
        this.clock = clock;
    }

    public record InboxPage(List<Notification> items, long total, long unreadCount, int page, int pageSize) {}

    @Transactional(readOnly = true)
    public InboxPage page(UUID userId, Optional<NotificationType> type, boolean isUnreadOnly, int page, int pageSize) {
        int size = Math.clamp(pageSize, 1, MAX_PAGE_SIZE);
        int index = Math.max(page, 0);
        return new InboxPage(
                notifications.page(userId, type, isUnreadOnly, index * size, size),
                notifications.count(userId, type, isUnreadOnly),
                notifications.unreadCount(userId),
                index,
                size);
    }

    @Transactional(readOnly = true)
    public long unreadCount(UUID userId) {
        return notifications.unreadCount(userId);
    }

    @Transactional
    public void markRead(UUID userId, UUID notificationId) {
        if (!notifications.markRead(userId, notificationId, clock.instant())) {
            throw new BusinessException(Kind.NOT_FOUND, "NOTIFICATION_NOT_FOUND", "Notification introuvable.");
        }
    }

    @Transactional
    public int markAllRead(UUID userId) {
        return notifications.markAllRead(userId, clock.instant());
    }
}
