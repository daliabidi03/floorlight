package tn.esprit.floorlight.challenges.infrastructure;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.challenges.domain.CompetitionNotices;

/** La publication et les annonces des concours, en SQL (V95). */
@Repository
class JdbcCompetitionNotices implements CompetitionNotices {

    private final JdbcClient jdbc;

    JdbcCompetitionNotices(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public Map<UUID, Instant> publishedAt(Collection<UUID> competitionIds) {
        Map<UUID, Instant> published = new HashMap<>();
        if (competitionIds.isEmpty()) {
            return published;
        }
        jdbc.sql("SELECT id, published_at FROM core.competitions" + " WHERE id IN (:ids) AND published_at IS NOT NULL")
                .param("ids", competitionIds)
                .query((row, rowNumber) -> published.put(
                        row.getObject("id", UUID.class),
                        row.getObject("published_at", OffsetDateTime.class).toInstant()))
                .list();
        return published;
    }

    @Override
    public void publish(UUID competitionId, Instant at) {
        jdbc.sql("UPDATE core.competitions SET published_at = :at WHERE id = :id AND published_at IS NULL")
                .param("at", at.atOffset(ZoneOffset.UTC))
                .param("id", competitionId)
                .update();
    }

    @Override
    public void announce(Announcement announcement) {
        jdbc.sql("INSERT INTO core.competition_announcements (id, competition_id, author_id, message, created_at)"
                        + " VALUES (:id, :competitionId, :authorId, :message, :createdAt)")
                .param("id", announcement.id())
                .param("competitionId", announcement.competitionId())
                .param("authorId", announcement.authorId())
                .param("message", announcement.message())
                .param("createdAt", announcement.createdAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public List<Announcement> announcementsOf(UUID competitionId) {
        return jdbc.sql("SELECT id, competition_id, author_id, message, created_at"
                        + " FROM core.competition_announcements WHERE competition_id = :id ORDER BY created_at DESC")
                .param("id", competitionId)
                .query((row, rowNumber) -> new Announcement(
                        row.getObject("id", UUID.class),
                        row.getObject("competition_id", UUID.class),
                        row.getObject("author_id", UUID.class),
                        row.getString("message"),
                        row.getObject("created_at", OffsetDateTime.class).toInstant()))
                .list();
    }
}
