package tn.esprit.floorlight.learning.infrastructure;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.ExerciseCheck;
import tn.esprit.floorlight.learning.domain.Exercises;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.SimulatorLink;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Exercices pratiques en SQL (JDBC) ; les seuils sont un objet JSON. */
@Repository
class JdbcExercises implements Exercises {

    private static final String SELECT = "SELECT e.code, e.lesson_slug, e.title, e.instructions, e.check_type,"
            + " e.parameters::text AS parameters, e.asset_class, e.simulator_label, e.simulator_path"
            + " FROM core.exercises e JOIN core.lessons l ON l.slug = e.lesson_slug"
            + " JOIN core.courses c ON c.level = l.course_level"
            + " WHERE e.archived_at IS NULL AND l.status = 'PUBLISHED'";
    private static final String ORDER = " ORDER BY c.position, l.position, e.position";
    private static final TypeReference<Map<String, BigDecimal>> PARAMETERS = new TypeReference<>() {};

    private final JdbcClient jdbc;
    private final JsonMapper jsonMapper;

    JdbcExercises(JdbcClient jdbc, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public List<Exercise> findByLesson(String lessonSlug) {
        return jdbc.sql(SELECT + " AND e.lesson_slug = :slug" + ORDER)
                .param("slug", lessonSlug)
                .query((row, rowNumber) -> exerciseOf(row))
                .list();
    }

    @Override
    public Optional<Exercise> findByCode(String code) {
        return jdbc.sql(SELECT + " AND e.code = :code")
                .param("code", code)
                .query((row, rowNumber) -> exerciseOf(row))
                .optional();
    }

    @Override
    public List<Exercise> findAll() {
        return jdbc.sql(SELECT + ORDER)
                .query((row, rowNumber) -> exerciseOf(row))
                .list();
    }

    private Exercise exerciseOf(ResultSet row) throws SQLException {
        String assetClass = row.getString("asset_class");
        return new Exercise(
                row.getString("code"),
                row.getString("lesson_slug"),
                row.getString("title"),
                row.getString("instructions"),
                ExerciseCheck.valueOf(row.getString("check_type")),
                jsonMapper.readValue(row.getString("parameters"), PARAMETERS),
                assetClass == null ? null : LessonAssetClass.valueOf(assetClass),
                new SimulatorLink(row.getString("simulator_label"), row.getString("simulator_path")));
    }
}
