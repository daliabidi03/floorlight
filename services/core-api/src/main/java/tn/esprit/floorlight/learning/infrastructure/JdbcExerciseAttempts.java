package tn.esprit.floorlight.learning.infrastructure;

import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.ExerciseAttempt;
import tn.esprit.floorlight.learning.domain.ExerciseAttempts;

/** Vérifications d'exercices en SQL (JDBC). */
@Repository
class JdbcExerciseAttempts implements ExerciseAttempts {

    private final JdbcClient jdbc;

    JdbcExerciseAttempts(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void add(ExerciseAttempt attempt) {
        jdbc.sql("INSERT INTO core.exercise_attempts (id, user_id, exercise_code, is_passed, explanation, checked_at)"
                        + " VALUES (:id, :userId, :code, :isPassed, :explanation, :checkedAt)")
                .param("id", attempt.id())
                .param("userId", attempt.userId())
                .param("code", attempt.exerciseCode())
                .param("isPassed", attempt.isPassed())
                .param("explanation", attempt.explanation())
                .param("checkedAt", attempt.checkedAt().atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public List<ExerciseAttempt> findByUser(UUID userId) {
        return jdbc.sql(
                        "SELECT id, user_id, exercise_code, is_passed, explanation, checked_at FROM core.exercise_attempts"
                                + " WHERE user_id = :userId ORDER BY checked_at DESC, id")
                .param("userId", userId)
                .query((row, rowNumber) -> new ExerciseAttempt(
                        row.getObject("id", UUID.class),
                        row.getObject("user_id", UUID.class),
                        row.getString("exercise_code"),
                        row.getBoolean("is_passed"),
                        row.getString("explanation"),
                        row.getTimestamp("checked_at").toInstant()))
                .list();
    }
}
