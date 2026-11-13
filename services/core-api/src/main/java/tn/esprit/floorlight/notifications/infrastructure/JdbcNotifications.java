package tn.esprit.floorlight.notifications.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.core.namedparam.SqlParameterSource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.notifications.domain.Notification;
import tn.esprit.floorlight.notifications.domain.NotificationType;
import tn.esprit.floorlight.notifications.domain.Notifications;

/** Les notifications, en SQL. */
@Repository
class JdbcNotifications implements Notifications {

    private static final String COLUMNS =
            "id, user_id, type, title, body, link, summary, group_key, subject_name, created_at, read_at";

    private final JdbcClient jdbc;
    private final NamedParameterJdbcTemplate batch;

    JdbcNotifications(JdbcClient jdbc, NamedParameterJdbcTemplate batch) {
        this.jdbc = jdbc;
        this.batch = batch;
    }

    @Override
    public void insert(Notification notification) {
        jdbc.sql("INSERT INTO core.notifications (" + COLUMNS + ")"
                        + " VALUES (:id, :userId, :type, :title, :body, :link, :summary, :groupKey, :subjectName,"
                        + " :createdAt, NULL)")
                .param("id", notification.id())
                .param("userId", notification.userId())
                .param("type", notification.type().name())
                .param("title", notification.title())
                .param("body", notification.body())
                .param("link", notification.link())
                .param("summary", notification.summary())
                .param("groupKey", notification.groupKey())
                .param("subjectName", notification.subjectName())
                .param("createdAt", utc(notification.createdAt()))
                .update();
    }

    @Override
    public void insertAll(List<Notification> notifications) {
        SqlParameterSource[] rows = notifications.stream()
                .map(notification -> new MapSqlParameterSource()
                        .addValue("id", notification.id())
                        .addValue("userId", notification.userId())
                        .addValue("type", notification.type().name())
                        .addValue("title", notification.title())
                        .addValue("body", notification.body())
                        .addValue("link", notification.link())
                        .addValue("summary", notification.summary())
                        .addValue("groupKey", notification.groupKey())
                        .addValue("subjectName", notification.subjectName())
                        .addValue("createdAt", utc(notification.createdAt())))
                .toArray(SqlParameterSource[]::new);
        batch.batchUpdate(
                "INSERT INTO core.notifications (" + COLUMNS + ")"
                        + " VALUES (:id, :userId, :type, :title, :body, :link, :summary, :groupKey, :subjectName,"
                        + " :createdAt, NULL)",
                rows);
    }

    @Override
    public List<Notification> page(
            UUID userId, Optional<NotificationType> type, boolean isUnreadOnly, int offset, int limit) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.notifications WHERE " + filter(type, isUnreadOnly)
                        + " ORDER BY created_at DESC, id DESC OFFSET :offset LIMIT :limit")
                .param("userId", userId)
                .param("type", type.map(Enum::name).orElse(""))
                .param("offset", offset)
                .param("limit", limit)
                .query(JdbcNotifications::notificationOf)
                .list();
    }

    @Override
    public long count(UUID userId, Optional<NotificationType> type, boolean isUnreadOnly) {
        return jdbc.sql("SELECT count(*) FROM core.notifications WHERE " + filter(type, isUnreadOnly))
                .param("userId", userId)
                .param("type", type.map(Enum::name).orElse(""))
                .query(Long.class)
                .single();
    }

    @Override
    public long unreadCount(UUID userId) {
        return jdbc.sql("SELECT count(*) FROM core.notifications WHERE user_id = :userId AND read_at IS NULL")
                .param("userId", userId)
                .query(Long.class)
                .single();
    }

    @Override
    public Map<UUID, Long> unreadCounts(Collection<UUID> userIds) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, Long> counts = new HashMap<>();
        batch.query(
                "SELECT user_id, count(*) AS unread FROM core.notifications"
                        + " WHERE read_at IS NULL AND user_id IN (:userIds) GROUP BY user_id",
                new MapSqlParameterSource("userIds", userIds),
                (ResultSet row) -> {
                    counts.put(row.getObject("user_id", UUID.class), row.getLong("unread"));
                });
        return counts;
    }

    @Override
    public boolean markRead(UUID userId, UUID notificationId, Instant now) {
        // Déjà lue : la date de la première lecture reste
        return jdbc.sql("UPDATE core.notifications SET read_at = coalesce(read_at, :now)"
                                + " WHERE id = :id AND user_id = :userId")
                        .param("now", utc(now))
                        .param("id", notificationId)
                        .param("userId", userId)
                        .update()
                == 1;
    }

    @Override
    public int markAllRead(UUID userId, Instant now) {
        return jdbc.sql("UPDATE core.notifications SET read_at = :now WHERE user_id = :userId AND read_at IS NULL")
                .param("now", utc(now))
                .param("userId", userId)
                .update();
    }

    @Override
    public void deleteAllOf(UUID userId) {
        jdbc.sql("DELETE FROM core.notifications WHERE user_id = :userId")
                .param("userId", userId)
                .update();
    }

    /** Le filtre de la page : le type vide (« ») les garde tous. */
    private static String filter(Optional<NotificationType> type, boolean isUnreadOnly) {
        return "user_id = :userId AND (:type = '' OR type = :type)" + (isUnreadOnly ? " AND read_at IS NULL" : "");
    }

    private static Notification notificationOf(ResultSet row, int rowNumber) throws SQLException {
        Timestamp readAt = row.getTimestamp("read_at");
        return new Notification(
                row.getObject("id", UUID.class),
                row.getObject("user_id", UUID.class),
                NotificationType.valueOf(row.getString("type")),
                row.getString("title"),
                row.getString("body"),
                row.getString("link"),
                row.getString("summary"),
                row.getString("group_key"),
                row.getString("subject_name"),
                row.getTimestamp("created_at").toInstant(),
                readAt == null ? null : readAt.toInstant());
    }

    static OffsetDateTime utc(Instant instant) {
        return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
    }
}
