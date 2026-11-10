package tn.esprit.floorlight.notifications.infrastructure;

import java.time.Instant;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.notifications.domain.DeliveryChannel;
import tn.esprit.floorlight.notifications.domain.NotificationPreferences;
import tn.esprit.floorlight.notifications.domain.NotificationType;

/** Les préférences de notification, une ligne par compte et par type réglé. */
@Repository
class JdbcNotificationPreferences implements NotificationPreferences {

    private final JdbcClient jdbc;

    JdbcNotificationPreferences(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Map<NotificationType, DeliveryChannel> channelsOf(UUID userId) {
        Map<NotificationType, DeliveryChannel> channels = new EnumMap<>(NotificationType.class);
        jdbc.sql("SELECT type, channel FROM core.notification_preferences WHERE user_id = :userId")
                .param("userId", userId)
                .query((row, rowNumber) -> channels.put(
                        NotificationType.valueOf(row.getString("type")),
                        DeliveryChannel.valueOf(row.getString("channel"))))
                .list();
        return channels;
    }

    @Override
    public Map<UUID, DeliveryChannel> channelsFor(NotificationType type, Collection<UUID> userIds) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, DeliveryChannel> channels = new HashMap<>();
        jdbc.sql("SELECT user_id, channel FROM core.notification_preferences"
                        + " WHERE type = :type AND user_id IN (:userIds)")
                .param("type", type.name())
                .param("userIds", userIds)
                .query((row, rowNumber) -> channels.put(
                        row.getObject("user_id", UUID.class), DeliveryChannel.valueOf(row.getString("channel"))))
                .list();
        return channels;
    }

    @Override
    public void save(UUID userId, Map<NotificationType, DeliveryChannel> channels, Instant now) {
        channels.forEach((type, channel) -> jdbc.sql("INSERT INTO core.notification_preferences"
                        + " (user_id, type, channel, updated_at) VALUES (:userId, :type, :channel, :now)"
                        + " ON CONFLICT (user_id, type) DO UPDATE SET channel = :channel, updated_at = :now")
                .param("userId", userId)
                .param("type", type.name())
                .param("channel", channel.name())
                .param("now", JdbcNotifications.utc(now))
                .update());
    }

    @Override
    public void deleteAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.notification_preferences WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }
}
