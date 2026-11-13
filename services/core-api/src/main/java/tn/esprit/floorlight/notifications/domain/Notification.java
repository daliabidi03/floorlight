package tn.esprit.floorlight.notifications.domain;

import java.time.Instant;
import java.util.UUID;

/**
 * Une notification remise ; {@code readAt} nul tant qu'elle n'est pas lue. Le résumé, qui et la clé
 * de regroupement : voir {@link NotificationDraft} (EXT-101).
 */
public record Notification(
        UUID id,
        UUID userId,
        NotificationType type,
        String title,
        String body,
        String link,
        String summary,
        String groupKey,
        String subjectName,
        Instant createdAt,
        Instant readAt) {

    public boolean isRead() {
        return readAt != null;
    }
}
