package tn.esprit.floorlight.learning.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.QuestionRef;
import tn.esprit.floorlight.learning.domain.QuizAttempt;
import tn.esprit.floorlight.learning.domain.QuizAttempts;
import tn.esprit.floorlight.learning.domain.QuizKind;
import tools.jackson.databind.json.JsonMapper;

/** Tentatives de quiz en SQL (JDBC) ; questions posées et réponses choisies en JSON. */
@Repository
class JdbcQuizAttempts implements QuizAttempts {

    private static final String COLUMNS = "id, user_id, kind, lesson_slug, course_level, questions::text AS questions,"
            + " answers::text AS answers, score, is_passed, started_at, submitted_at";

    private final JdbcClient jdbc;
    private final JsonMapper jsonMapper;

    JdbcQuizAttempts(JdbcClient jdbc, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public void add(QuizAttempt attempt) {
        jdbc.sql("INSERT INTO core.quiz_attempts (id, user_id, kind, lesson_slug, course_level, questions, answers,"
                        + " score, is_passed, started_at, submitted_at) VALUES (:id, :userId, :kind, :lessonSlug,"
                        + " :courseLevel, CAST(:questions AS jsonb), CAST(:answers AS jsonb), :score, :isPassed,"
                        + " :startedAt, :submittedAt)")
                .param("id", attempt.id())
                .param("userId", attempt.userId())
                .param("kind", attempt.kind().name())
                .param("lessonSlug", attempt.lessonSlug())
                .param(
                        "courseLevel",
                        attempt.courseLevel() == null
                                ? null
                                : attempt.courseLevel().name())
                .param("questions", jsonMapper.writeValueAsString(attempt.questions()))
                .param("answers", attempt.answers() == null ? null : jsonMapper.writeValueAsString(attempt.answers()))
                .param("score", attempt.score())
                .param("isPassed", attempt.isPassed())
                .param("startedAt", attempt.startedAt().atOffset(ZoneOffset.UTC))
                .param(
                        "submittedAt",
                        attempt.submittedAt() == null
                                ? null
                                : attempt.submittedAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public boolean submit(QuizAttempt attempt) {
        return jdbc.sql("UPDATE core.quiz_attempts SET answers = CAST(:answers AS jsonb), score = :score,"
                                + " is_passed = :isPassed, submitted_at = :submittedAt"
                                + " WHERE id = :id AND submitted_at IS NULL")
                        .param("id", attempt.id())
                        .param("answers", jsonMapper.writeValueAsString(attempt.answers()))
                        .param("score", attempt.score())
                        .param("isPassed", attempt.isPassed())
                        .param("submittedAt", attempt.submittedAt().atOffset(ZoneOffset.UTC))
                        .update()
                == 1;
    }

    @Override
    public Optional<QuizAttempt> findById(UUID attemptId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.quiz_attempts WHERE id = :id")
                .param("id", attemptId)
                .query((row, rowNumber) -> attemptOf(row))
                .optional();
    }

    @Override
    public List<QuizAttempt> findSubmittedByUser(UUID userId) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM core.quiz_attempts"
                        + " WHERE user_id = :userId AND submitted_at IS NOT NULL ORDER BY submitted_at DESC, id")
                .param("userId", userId)
                .query((row, rowNumber) -> attemptOf(row))
                .list();
    }

    private QuizAttempt attemptOf(ResultSet row) throws SQLException {
        String courseLevel = row.getString("course_level");
        String answers = row.getString("answers");
        return new QuizAttempt(
                row.getObject("id", UUID.class),
                row.getObject("user_id", UUID.class),
                QuizKind.valueOf(row.getString("kind")),
                row.getString("lesson_slug"),
                courseLevel == null ? null : CourseLevel.valueOf(courseLevel),
                List.of(jsonMapper.readValue(row.getString("questions"), QuestionRef[].class)),
                answers == null ? null : List.of(jsonMapper.readValue(answers, Integer[].class)),
                (Integer) row.getObject("score", Integer.class),
                (Boolean) row.getObject("is_passed", Boolean.class),
                instantOf(row.getTimestamp("started_at")),
                instantOf(row.getTimestamp("submitted_at")));
    }

    private static Instant instantOf(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toInstant();
    }
}
