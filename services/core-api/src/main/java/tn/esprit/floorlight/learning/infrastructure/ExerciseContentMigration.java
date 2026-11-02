package tn.esprit.floorlight.learning.infrastructure;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.zip.CRC32;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.migration.Context;
import org.flywaydb.core.api.migration.JavaMigration;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.ExerciseCheck;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.SimulatorLink;
import tools.jackson.databind.json.JsonMapper;

/**
 * Migration V44 (ADR-023 D11) : charge les exercices pratiques de {@code resources/academy/exercices.json},
 * vérifiés d'abord (consigne, seuils, leçon existante, lien vers un écran de l'application).
 */
@Component
class ExerciseContentMigration implements JavaMigration {

    static final String FILE = "academy/exercices.json";
    private static final MigrationVersion VERSION = MigrationVersion.fromVersion("44");

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    record ExerciseFile(
            String code,
            String lessonSlug,
            String title,
            String instructions,
            ExerciseCheck check,
            Map<String, BigDecimal> parameters,
            LessonAssetClass assetClass,
            SimulatorLink simulatorLink) {

        Exercise toExercise() {
            return new Exercise(code, lessonSlug, title, instructions, check, parameters, assetClass, simulatorLink);
        }
    }

    record ExercisesFile(List<ExerciseFile> exercises) {}

    @Override
    public MigrationVersion getVersion() {
        return VERSION;
    }

    @Override
    public String getDescription() {
        return "exercices de l'Académie";
    }

    @Override
    public Integer getChecksum() {
        CRC32 crc = new CRC32();
        crc.update(bytes());
        return (int) crc.getValue();
    }

    @Override
    public boolean canExecuteInTransaction() {
        return true;
    }

    /** Les exercices du fichier, vérifiés un à un. */
    static List<Exercise> load(JsonMapper jsonMapper) {
        return jsonMapper.readValue(bytes(), ExercisesFile.class).exercises().stream()
                .map(ExerciseFile::toExercise)
                .toList();
    }

    @Override
    public void migrate(Context context) throws SQLException {
        List<Exercise> exercises = load(jsonMapper);
        Connection connection = context.getConnection();
        Set<String> lessons = lessonSlugs(connection);
        List<String> unknown = exercises.stream()
                .map(Exercise::lessonSlug)
                .filter(slug -> !lessons.contains(slug))
                .distinct()
                .toList();
        if (!unknown.isEmpty()) {
            throw new IllegalStateException("Exercices rattachés à des leçons inconnues : " + unknown);
        }
        Map<String, Integer> positions = new HashMap<>();
        try (PreparedStatement statement = connection.prepareStatement(
                "INSERT INTO core.exercises (code, lesson_slug, position, title, instructions, check_type, parameters,"
                        + " asset_class, simulator_label, simulator_path) VALUES (?, ?, ?, ?, ?, ?, CAST(? AS jsonb), ?, ?, ?)")) {
            for (Exercise exercise : exercises) {
                statement.setString(1, exercise.code());
                statement.setString(2, exercise.lessonSlug());
                statement.setInt(3, positions.merge(exercise.lessonSlug(), 1, Integer::sum));
                statement.setString(4, exercise.title());
                statement.setString(5, exercise.instructions());
                statement.setString(6, exercise.check().name());
                statement.setString(7, jsonMapper.writeValueAsString(exercise.parameters()));
                statement.setString(
                        8,
                        exercise.assetClass() == null
                                ? null
                                : exercise.assetClass().name());
                statement.setString(9, exercise.simulatorLink().label());
                statement.setString(10, exercise.simulatorLink().path());
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }

    private static Set<String> lessonSlugs(Connection connection) throws SQLException {
        Set<String> slugs = new HashSet<>();
        try (PreparedStatement statement = connection.prepareStatement("SELECT slug FROM core.lessons");
                ResultSet rows = statement.executeQuery()) {
            while (rows.next()) {
                slugs.add(rows.getString(1));
            }
        }
        return slugs;
    }

    private static byte[] bytes() {
        try (InputStream input = ExerciseContentMigration.class.getClassLoader().getResourceAsStream(FILE)) {
            if (input == null) {
                throw new IllegalStateException("Fichier des exercices introuvable : " + FILE);
            }
            return input.readAllBytes();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
