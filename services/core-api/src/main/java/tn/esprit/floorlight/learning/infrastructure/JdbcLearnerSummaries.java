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

/** Le résumé de chaque élève en une requête (ADR-027 D5) : lectures, quiz, évaluations, exercices. */
@Repository
class JdbcLearnerSummaries implements LearnerSummaries {

    private static final String SUMMARIES = """
            WITH activity AS (
                SELECT user_id, read_at AS at FROM core.lesson_reads
                UNION ALL SELECT user_id, submitted_at FROM core.quiz_attempts WHERE submitted_at IS NOT NULL
                UNION ALL SELECT user_id, checked_at FROM core.exercise_attempts
            )
            SELECT learner.user_id,
                   (SELECT count(*) FROM core.lesson_reads r WHERE r.user_id = learner.user_id) AS lessons_read,
                   (SELECT count(DISTINCT q.lesson_slug) FROM core.quiz_attempts q
                     WHERE q.user_id = learner.user_id AND q.kind = 'LESSON' AND q.is_passed) AS quizzes_passed,
                   (SELECT count(DISTINCT q.course_level) FROM core.quiz_attempts q
                     WHERE q.user_id = learner.user_id AND q.kind = 'EVALUATION' AND q.is_passed) AS evaluations_passed,
                   (SELECT count(DISTINCT e.exercise_code) FROM core.exercise_attempts e
                     WHERE e.user_id = learner.user_id AND e.is_passed) AS exercises_passed,
                   learner.last_activity_at
            FROM (SELECT user_id, max(at) AS last_activity_at FROM activity GROUP BY user_id) learner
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
