package tn.esprit.floorlight.learning.infrastructure;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.Academy;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.CourseOutline;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.LessonOutline;
import tn.esprit.floorlight.learning.domain.PlacedLesson;
import tools.jackson.databind.json.JsonMapper;

/** Parcours et leçons en SQL (JDBC) ; le contenu d'une leçon est relu depuis son JSON et revérifié. */
@Repository
class JdbcAcademy implements Academy {

    private final JdbcClient jdbc;
    private final JsonMapper jsonMapper;

    JdbcAcademy(JdbcClient jdbc, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
    }

    private record OutlineRow(CourseLevel level, String courseTitle, String courseSummary, LessonOutline lesson) {}

    @Override
    public List<CourseOutline> outlines() {
        List<OutlineRow> rows = jdbc.sql("SELECT c.level, c.title AS course_title, c.summary AS course_summary,"
                        + " l.slug, l.title, l.summary, l.duration_minutes, l.asset_class"
                        + " FROM core.courses c JOIN core.lessons l ON l.course_level = c.level"
                        + " WHERE l.status = 'PUBLISHED' ORDER BY c.position, l.position")
                .query((row, rowNumber) -> new OutlineRow(
                        CourseLevel.valueOf(row.getString("level")),
                        row.getString("course_title"),
                        row.getString("course_summary"),
                        outlineOf(row)))
                .list();
        Map<CourseLevel, List<OutlineRow>> byCourse = new LinkedHashMap<>();
        rows.forEach(row -> byCourse.computeIfAbsent(row.level(), level -> new ArrayList<>())
                .add(row));
        return byCourse.values().stream()
                .map(courseRows -> new CourseOutline(
                        courseRows.getFirst().level(),
                        courseRows.getFirst().courseTitle(),
                        courseRows.getFirst().courseSummary(),
                        courseRows.stream().map(OutlineRow::lesson).toList()))
                .toList();
    }

    @Override
    public Optional<PlacedLesson> findLesson(String slug) {
        return jdbc.sql("SELECT slug, course_level, position, title, summary, duration_minutes, asset_class,"
                        + " content::text AS content FROM core.lessons WHERE slug = :slug AND status = 'PUBLISHED'")
                .param("slug", slug)
                .query((row, rowNumber) -> new PlacedLesson(
                        CourseLevel.valueOf(row.getString("course_level")), row.getInt("position"), lessonOf(row)))
                .optional();
    }

    private record LessonSkills(String slug, List<String> skills) {}

    @Override
    public Map<String, List<String>> skillsByLesson() {
        return jdbc
                .sql("SELECT slug, content -> 'skills' AS skills FROM core.lessons")
                .query((row, rowNumber) -> new LessonSkills(
                        row.getString("slug"), List.of(jsonMapper.readValue(row.getString("skills"), String[].class))))
                .list()
                .stream()
                .collect(Collectors.toMap(LessonSkills::slug, LessonSkills::skills));
    }

    private Lesson lessonOf(ResultSet row) throws SQLException {
        LessonContent content = jsonMapper.readValue(row.getString("content"), LessonContent.class);
        return new Lesson(
                row.getString("slug"),
                row.getString("title"),
                row.getString("summary"),
                row.getInt("duration_minutes"),
                assetClassOf(row),
                content.skills(),
                content.glossaryCodes(),
                content.sections(),
                content.diagram(),
                content.simulatorLink());
    }

    private static LessonOutline outlineOf(ResultSet row) throws SQLException {
        return new LessonOutline(
                row.getString("slug"),
                row.getString("title"),
                row.getString("summary"),
                row.getInt("duration_minutes"),
                assetClassOf(row));
    }

    private static LessonAssetClass assetClassOf(ResultSet row) throws SQLException {
        String assetClass = row.getString("asset_class");
        return assetClass == null ? null : LessonAssetClass.valueOf(assetClass);
    }
}
