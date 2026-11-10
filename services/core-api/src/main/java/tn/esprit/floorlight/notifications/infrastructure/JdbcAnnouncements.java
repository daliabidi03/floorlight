package tn.esprit.floorlight.notifications.infrastructure;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.notifications.domain.Announcement;
import tn.esprit.floorlight.notifications.domain.Announcements;

/** L'historique des annonces, en SQL. */
@Repository
class JdbcAnnouncements implements Announcements {

    private final JdbcClient jdbc;

    JdbcAnnouncements(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void insert(Announcement announcement) {
        jdbc.sql("INSERT INTO core.announcements (id, author_id, audience, title, body, recipients, sent_at)"
                        + " VALUES (:id, :authorId, :audience, :title, :body, :recipients, :sentAt)")
                .param("id", announcement.id())
                .param("authorId", announcement.authorId())
                .param("audience", announcement.audience())
                .param("title", announcement.title())
                .param("body", announcement.body())
                .param("recipients", announcement.recipients())
                .param("sentAt", JdbcNotifications.utc(announcement.sentAt()))
                .update();
    }

    @Override
    public List<Announcement> recent(int limit) {
        return jdbc.sql("SELECT id, author_id, audience, title, body, recipients, sent_at FROM core.announcements"
                        + " ORDER BY sent_at DESC LIMIT :limit")
                .param("limit", limit)
                .query((row, rowNumber) -> new Announcement(
                        row.getObject("id", UUID.class),
                        row.getObject("author_id", UUID.class),
                        row.getString("audience"),
                        row.getString("title"),
                        row.getString("body"),
                        row.getInt("recipients"),
                        row.getTimestamp("sent_at").toInstant()))
                .list();
    }
}
