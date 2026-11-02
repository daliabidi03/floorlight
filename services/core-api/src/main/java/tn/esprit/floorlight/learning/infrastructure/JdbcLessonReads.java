package tn.esprit.floorlight.learning.infrastructure;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.LessonReads;

/** Premières lectures des leçons en SQL (JDBC) : une relecture ne remplace pas la date. */
@Repository
class JdbcLessonReads implements LessonReads {

    private final JdbcClient jdbc;

    JdbcLessonReads(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private record Read(String lessonSlug, Instant readAt) {}

    @Override
    public void markRead(UUID userId, String lessonSlug, Instant readAt) {
        jdbc.sql("INSERT INTO core.lesson_reads (user_id, lesson_slug, read_at) VALUES (:userId, :slug, :readAt)"
                        + " ON CONFLICT (user_id, lesson_slug) DO NOTHING")
                .param("userId", userId)
                .param("slug", lessonSlug)
                .param("readAt", readAt.atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public Map<String, Instant> findByUser(UUID userId) {
        return jdbc
                .sql("SELECT lesson_slug, read_at FROM core.lesson_reads WHERE user_id = :userId")
                .param("userId", userId)
                .query((row, rowNumber) -> new Read(
                        row.getString("lesson_slug"),
                        row.getTimestamp("read_at").toInstant()))
                .list()
                .stream()
                .collect(Collectors.toMap(Read::lessonSlug, Read::readAt));
    }
}
