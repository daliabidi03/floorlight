package tn.esprit.floorlight.learning.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.QuestionRef;
import tn.esprit.floorlight.learning.domain.QuizQuestion;
import tn.esprit.floorlight.learning.domain.QuizQuestions;
import tn.esprit.floorlight.learning.domain.StoredQuestion;
import tools.jackson.databind.json.JsonMapper;

/** Questions des quiz en SQL (JDBC) ; les réponses possibles sont un tableau JSON. */
@Repository
class JdbcQuizQuestions implements QuizQuestions {

    private static final String COLUMNS =
            "q.lesson_slug, q.position, q.prompt, q.choices::text AS choices, q.answer_index, q.explanation";

    /** Les questions posées aux élèves : actives, d'une leçon publiée (ADR-027 D3). */
    private static final String ASKED = "q.archived_at IS NULL AND l.status = 'PUBLISHED'";

    private final JdbcClient jdbc;
    private final JsonMapper jsonMapper;

    JdbcQuizQuestions(JdbcClient jdbc, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public List<StoredQuestion> findByLesson(String lessonSlug) {
        return jdbc.sql("SELECT " + COLUMNS
                        + " FROM core.quiz_questions q JOIN core.lessons l ON l.slug = q.lesson_slug"
                        + " WHERE q.lesson_slug = :slug AND " + ASKED + " ORDER BY q.position")
                .param("slug", lessonSlug)
                .query((row, rowNumber) -> questionOf(row))
                .list();
    }

    @Override
    public List<StoredQuestion> findByCourse(CourseLevel level) {
        return jdbc.sql("SELECT " + COLUMNS
                        + " FROM core.quiz_questions q JOIN core.lessons l ON l.slug = q.lesson_slug"
                        + " WHERE l.course_level = :level AND " + ASKED + " ORDER BY l.position, q.position")
                .param("level", level.name())
                .query((row, rowNumber) -> questionOf(row))
                .list();
    }

    @Override
    public List<StoredQuestion> findByRefs(List<QuestionRef> refs) {
        List<String> slugs =
                refs.stream().map(QuestionRef::lessonSlug).distinct().toList();
        if (slugs.isEmpty()) {
            return List.of();
        }
        Map<QuestionRef, StoredQuestion> found = jdbc
                .sql("SELECT " + COLUMNS + " FROM core.quiz_questions q WHERE q.lesson_slug IN (:slugs)")
                .param("slugs", slugs)
                .query((row, rowNumber) -> questionOf(row))
                .list()
                .stream()
                .collect(Collectors.toMap(StoredQuestion::ref, Function.identity()));
        return refs.stream().filter(found::containsKey).map(found::get).toList();
    }

    private StoredQuestion questionOf(ResultSet row) throws SQLException {
        return new StoredQuestion(
                new QuestionRef(row.getString("lesson_slug"), row.getInt("position")),
                new QuizQuestion(
                        row.getString("prompt"),
                        List.of(jsonMapper.readValue(row.getString("choices"), String[].class)),
                        row.getInt("answer_index"),
                        row.getString("explanation")));
    }
}
