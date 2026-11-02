package tn.esprit.floorlight.learning.infrastructure;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.migration.Context;
import org.flywaydb.core.api.migration.JavaMigration;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.AcademyContent;
import tn.esprit.floorlight.learning.domain.Course;
import tn.esprit.floorlight.learning.domain.Lesson;
import tools.jackson.databind.json.JsonMapper;

/**
 * Migration V40 (ADR-023 D1) : charge en base les parcours et les leçons écrits dans
 * {@code resources/academy/*.json}, après les avoir vérifiés d'un bloc (D2), puis relie chaque terme
 * du glossaire à la première leçon qui le cite (D5). Un contenu invalide fait échouer la migration.
 */
@Component
class AcademyContentMigration implements JavaMigration {

    private static final MigrationVersion VERSION = MigrationVersion.fromVersion("40");

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @Override
    public MigrationVersion getVersion() {
        return VERSION;
    }

    @Override
    public String getDescription() {
        return "contenu de l'Académie";
    }

    @Override
    public Integer getChecksum() {
        return AcademyContentFiles.checksum();
    }

    @Override
    public boolean canExecuteInTransaction() {
        return true;
    }

    @Override
    public void migrate(Context context) throws SQLException {
        AcademyContent content = AcademyContentFiles.load(jsonMapper).content();
        Connection connection = context.getConnection();
        content.requireGlossaryCodes(glossaryCodes(connection));
        insertCourses(connection, content.courses());
        for (Course course : content.courses()) {
            insertLessons(connection, course);
        }
        linkGlossaryToLessons(connection, content.lessons());
    }

    private static Set<String> glossaryCodes(Connection connection) throws SQLException {
        Set<String> codes = new HashSet<>();
        try (PreparedStatement statement = connection.prepareStatement("SELECT code FROM core.glossary_terms");
                ResultSet rows = statement.executeQuery()) {
            while (rows.next()) {
                codes.add(rows.getString(1));
            }
        }
        return codes;
    }

    private static void insertCourses(Connection connection, List<Course> courses) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO core.courses (level, position, title, summary) VALUES (?, ?, ?, ?)")) {
            for (int index = 0; index < courses.size(); index++) {
                Course course = courses.get(index);
                statement.setString(1, course.level().name());
                statement.setInt(2, index + 1);
                statement.setString(3, course.title());
                statement.setString(4, course.summary());
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private void insertLessons(Connection connection, Course course) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO core.lessons (slug, course_level, position, title, summary, duration_minutes,"
                        + " asset_class, content) VALUES (?, ?, ?, ?, ?, ?, ?, CAST(? AS jsonb))")) {
            for (int index = 0; index < course.lessons().size(); index++) {
                Lesson lesson = course.lessons().get(index);
                statement.setString(1, lesson.slug());
                statement.setString(2, course.level().name());
                statement.setInt(3, index + 1);
                statement.setString(4, lesson.title());
                statement.setString(5, lesson.summary());
                statement.setInt(6, lesson.durationMinutes());
                statement.setString(
                        7, lesson.isAssetClassSheet() ? lesson.assetClass().name() : null);
                statement.setString(8, jsonMapper.writeValueAsString(contentOf(lesson)));
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    /** Chaque terme renvoie à la première leçon qui le cite, parcours après parcours (CTX-03). */
    private static void linkGlossaryToLessons(Connection connection, List<Lesson> lessons) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "UPDATE core.glossary_terms SET lesson_slug = ? WHERE code = ? AND lesson_slug IS NULL")) {
            for (Lesson lesson : lessons) {
                for (String code : lesson.glossaryCodes()) {
                    statement.setString(1, lesson.slug());
                    statement.setString(2, code);
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }

    static LessonContent contentOf(Lesson lesson) {
        return new LessonContent(
                lesson.skills(), lesson.glossaryCodes(), lesson.sections(), lesson.diagram(), lesson.simulatorLink());
    }
}
