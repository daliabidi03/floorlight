package tn.esprit.floorlight.learning.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.LearnerSummaries;

/**
 * Le résumé de chaque élève en une requête (ADR-027 D5) : lectures, quiz, évaluations, exercices, et
 * sa dernière activité sur la plateforme (EXT-242).
 */
@Repository
class JdbcLearnerSummaries implements LearnerSummaries {

    // La dernière activité : la même que celle des statistiques (core.client_last_activity, EXT-242),
    // une action faite par le client lui-même au journal ou une activité de formation
    private static final String SUMMARIES = """
            SELECT learner.user_id,
                   (SELECT count(*) FROM core.lesson_reads r WHERE r.user_id = learner.user_id) AS lessons_read,
                   (SELECT count(DISTINCT q.lesson_slug) FROM core.quiz_attempts q
                     WHERE q.user_id = learner.user_id AND q.kind = 'LESSON' AND q.is_passed) AS quizzes_passed,
                   (SELECT count(DISTINCT q.course_level) FROM core.quiz_attempts q
                     WHERE q.user_id = learner.user_id AND q.kind = 'EVALUATION' AND q.is_passed) AS evaluations_passed,
                   (SELECT count(DISTINCT e.exercise_code) FROM core.exercise_attempts e
                     WHERE e.user_id = learner.user_id AND e.is_passed) AS exercises_passed,
                   learner.last_activity_at
            FROM core.client_last_activity('-infinity', now()) learner
            """;

    private final JdbcClient jdbc;

    JdbcLearnerSummaries(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private record Row(UUID userId, LearnerSummary summary) {}

    @Override
    public Map<UUID, LearnerSummary> all() {
        return jdbc
                .sql(SUMMARIES)
                .query((row, number) -> new Row(row.getObject("user_id", UUID.class), summaryOf(row)))
                .list()
                .stream()
                .collect(Collectors.toMap(Row::userId, Row::summary));
    }

    private static LearnerSummary summaryOf(ResultSet row) throws SQLException {
        OffsetDateTime last = row.getObject("last_activity_at", OffsetDateTime.class);
        Instant lastActivityAt = last == null ? null : last.toInstant();
        return new LearnerSummary(
                row.getInt("lessons_read"),
                row.getInt("quizzes_passed"),
                row.getInt("evaluations_passed"),
                row.getInt("exercises_passed"),
                lastActivityAt);
    }
}
