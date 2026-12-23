package tn.esprit.floorlight.learning.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.Homework;
import tn.esprit.floorlight.learning.domain.HomeworkGrade.BestQuiz;
import tn.esprit.floorlight.learning.domain.Homeworks;

/** Devoirs en SQL (JDBC) ; la correction lit les tentatives de quiz de l'Académie. */
@Repository
class JdbcHomeworks implements Homeworks {

    private static final String SELECT = """
            SELECT h.id, h.title, h.instructions, h.due_at, h.created_by, h.created_at,
                   ARRAY(SELECT l.lesson_slug FROM core.homework_lessons l
                          WHERE l.homework_id = h.id ORDER BY l.position) AS lesson_slugs
            FROM core.homework h
            WHERE h.archived_at IS NULL
              AND EXISTS (SELECT 1 FROM core.homework_lessons l WHERE l.homework_id = h.id)
            """;

    private static final String BEST_QUIZZES = """
            SELECT DISTINCT ON (q.user_id, q.lesson_slug)
                   q.user_id, q.lesson_slug, q.score, jsonb_array_length(q.questions) AS question_count, q.is_passed
            FROM core.quiz_attempts q
            JOIN core.homework_lessons l ON l.lesson_slug = q.lesson_slug AND l.homework_id = :id
            WHERE q.kind = 'LESSON' AND q.submitted_at <= :dueAt AND jsonb_array_length(q.questions) > 0
            ORDER BY q.user_id, q.lesson_slug,
                     q.score::numeric / jsonb_array_length(q.questions) DESC, q.submitted_at
            """;

    private final JdbcClient jdbc;

    JdbcHomeworks(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private record Row(UUID userId, String lessonSlug, BestQuiz quiz) {}

    @Override
    public void add(Homework homework) {
        jdbc.sql("INSERT INTO core.homework (id, title, instructions, due_at, created_by, created_at)"
                        + " VALUES (:id, :title, :instructions, :dueAt, :createdBy, :createdAt)")
                .param("id", homework.id())
                .param("title", homework.title())
                .param("instructions", homework.instructions())
                .param("dueAt", homework.dueAt().atOffset(ZoneOffset.UTC))
                .param("createdBy", homework.createdBy())
                .param("createdAt", homework.createdAt().atOffset(ZoneOffset.UTC))
                .update();
        for (int index = 0; index < homework.lessonSlugs().size(); index++) {
            jdbc.sql("INSERT INTO core.homework_lessons (homework_id, lesson_slug, position)"
                            + " VALUES (:id, :slug, :position)")
                    .param("id", homework.id())
                    .param("slug", homework.lessonSlugs().get(index))
                    .param("position", index + 1)
                    .update();
        }
    }

    @Override
    public void archive(UUID homeworkId, Instant at) {
        jdbc.sql("UPDATE core.homework SET archived_at = :at WHERE id = :id")
                .param("id", homeworkId)
                .param("at", at.atOffset(ZoneOffset.UTC))
                .update();
    }

    @Override
    public Optional<Homework> findById(UUID homeworkId) {
        return jdbc.sql(SELECT + " AND h.id = :id")
                .param("id", homeworkId)
                .query(JdbcHomeworks::homework)
                .optional();
    }

    @Override
    public List<Homework> findAll() {
        return jdbc.sql(SELECT + " ORDER BY h.due_at DESC, h.id")
                .query(JdbcHomeworks::homework)
                .list();
    }

    @Override
    public Map<UUID, Map<String, BestQuiz>> bestQuizzesOf(Homework homework) {
        Map<UUID, Map<String, BestQuiz>> byLearner = new HashMap<>();
        jdbc.sql(BEST_QUIZZES)
                .param("id", homework.id())
                .param("dueAt", homework.dueAt().atOffset(ZoneOffset.UTC))
                .query((row, number) -> new Row(
                        row.getObject("user_id", UUID.class),
                        row.getString("lesson_slug"),
                        new BestQuiz(row.getInt("score"), row.getInt("question_count"), row.getBoolean("is_passed"))))
                .list()
                .forEach(row -> byLearner
                        .computeIfAbsent(row.userId(), learner -> new HashMap<>())
                        .put(row.lessonSlug(), row.quiz()));
        return byLearner;
    }

    private static Homework homework(ResultSet row, int number) throws SQLException {
        return new Homework(
                row.getObject("id", UUID.class),
                row.getString("title"),
                row.getString("instructions"),
                List.of((String[]) row.getArray("lesson_slugs").getArray()),
                row.getTimestamp("due_at").toInstant(),
                row.getObject("created_by", UUID.class),
                row.getTimestamp("created_at").toInstant());
    }
}
