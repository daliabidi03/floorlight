package tn.esprit.floorlight.notifications.domain;

import java.time.Instant;
import java.util.UUID;

/** Une notification remise ; {@code readAt} nul tant qu'elle n'est pas lue. */
public record Notification(
        UUID id,
        UUID userId,
        NotificationType type,
        String title,
        String body,
        String link,
        Instant createdAt,
        Instant readAt) {

    public boolean isRead() {
        return readAt != null;
    }
}
