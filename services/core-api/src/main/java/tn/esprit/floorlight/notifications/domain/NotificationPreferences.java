package tn.esprit.floorlight.notifications.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/** Le choix de chaque compte, type par type ; un type absent suit {@link DeliveryChannel#DEFAULT}. */
public interface NotificationPreferences {

    Map<NotificationType, DeliveryChannel> channelsOf(UUID userId);

    /** Le choix de plusieurs comptes pour un type, en une lecture ; un compte qui n'a rien réglé est absent. */
    Map<UUID, DeliveryChannel> channelsFor(NotificationType type, Collection<UUID> userIds);

    void save(UUID userId, Map<NotificationType, DeliveryChannel> channels, Instant now);

    void deleteAllOf(UUID userId);
}
