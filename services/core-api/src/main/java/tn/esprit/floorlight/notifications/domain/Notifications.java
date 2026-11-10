package tn.esprit.floorlight.notifications.domain;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/** Les notifications de chaque compte. */
public interface Notifications {

    void insert(Notification notification);

    /** Plusieurs notifications d'un coup (une annonce à des centaines de comptes). */
    void insertAll(List<Notification> notifications);

    /** Une page, de la plus récente à la plus ancienne ; {@code type} vide : tous les types. */
    List<Notification> page(UUID userId, Optional<NotificationType> type, boolean isUnreadOnly, int offset, int limit);

    long count(UUID userId, Optional<NotificationType> type, boolean isUnreadOnly);

    long unreadCount(UUID userId);

    /** Le nombre de non lues de chaque compte, en une lecture ; un compte sans non lue est absent. */
    Map<UUID, Long> unreadCounts(Collection<UUID> userIds);

    /** Faux si la notification n'est pas à ce compte. */
    boolean markRead(UUID userId, UUID notificationId, Instant now);

    int markAllRead(UUID userId, Instant now);

    void deleteAllOf(UUID userId);
}
