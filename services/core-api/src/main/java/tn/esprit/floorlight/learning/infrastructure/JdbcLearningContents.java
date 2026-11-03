package tn.esprit.floorlight.learning.infrastructure;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.Exercise;
import tn.esprit.floorlight.learning.domain.ExerciseCheck;
import tn.esprit.floorlight.learning.domain.LearningContents;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.LessonStatus;
import tn.esprit.floorlight.learning.domain.PlacedLesson;
import tn.esprit.floorlight.learning.domain.QuizQuestion;
import tn.esprit.floorlight.learning.domain.SimulatorLink;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** Les contenus pédagogiques du formateur en SQL (ADR-027) : tous états compris. */
@Repository
class JdbcLearningContents implements LearningContents {

    private static final TypeReference<Map<String, BigDecimal>> PARAMETERS = new TypeReference<>() {};
    private static final String EXERCISE_COLUMNS = "code, lesson_slug, position, title, instructions, check_type,"
            + " parameters::text AS parameters, asset_class, simulator_label, simulator_path, archived_at";

    private final JdbcClient jdbc;
    private final JsonMapper jsonMapper;

    JdbcLearningContents(JdbcClient jdbc, JsonMapper jsonMapper) {
        this.jdbc = jdbc;
        this.jsonMapper = jsonMapper;
    }

    @Override
    public List<CourseText> courses() {
        return jdbc.sql("SELECT level, title, summary FROM core.courses ORDER BY position")
                .query((row, number) -> new CourseText(
                        CourseLevel.valueOf(row.getString("level")), row.getString("title"), row.getString("summary")))
                .list();
    }

    @Override
    public boolean updateCourse(CourseText course, Instant now) {
        return jdbc.sql("UPDATE core.courses SET title = :title, summary = :summary, updated_at = :now"
                                + " WHERE level = :level")
                        .param("title", course.title())
                        .param("summary", course.summary())
                        .param("now", utc(now))
                        .param("level", course.level().name())
                        .update()
                == 1;
    }

    @Override
    public List<LessonEntry> lessons() {
        return jdbc.sql("SELECT l.course_level, l.position, l.slug, l.title, l.status, l.version, l.asset_class,"
                        + " l.updated_at,"
                        + " (SELECT count(*) FROM core.quiz_questions q WHERE q.lesson_slug = l.slug"
                        + " AND q.archived_at IS NULL) AS questions,"
                        + " (SELECT count(*) FROM core.exercises e WHERE e.lesson_slug = l.slug"
                        + " AND e.archived_at IS NULL) AS exercises"
                        + " FROM core.lessons l JOIN core.courses c ON c.level = l.course_level"
                        + " ORDER BY c.position, l.position")
                .query((row, number) -> new LessonEntry(
                        CourseLevel.valueOf(row.getString("course_level")),
                        row.getInt("position"),
                        row.getString("slug"),
                        row.getString("title"),
                        LessonStatus.valueOf(row.getString("status")),
                        row.getInt("version"),
                        row.getInt("questions"),
                        row.getInt("exercises"),
                        assetClassOf(row),
                        instant(row, "updated_at")))
                .list();
    }

    @Override
    public Optional<EditableLesson> findLesson(String slug) {
        return jdbc.sql("SELECT slug, course_level, position, title, summary, duration_minutes, asset_class,"
                        + " content::text AS content, status, version, updated_at FROM core.lessons WHERE slug = :slug")
                .param("slug", slug)
                .query((row, number) -> new EditableLesson(
                        new PlacedLesson(
                                CourseLevel.valueOf(row.getString("course_level")),
                                row.getInt("position"),
                                lessonOf(row)),
                        LessonStatus.valueOf(row.getString("status")),
                        row.getInt("version"),
                        instant(row, "updated_at")))
                .optional();
    }

    @Override
    public Set<String> lessonSlugs() {
        return new HashSet<>(
                jdbc.sql("SELECT slug FROM core.lessons").query(String.class).list());
    }

    @Override
    public int nextPosition(CourseLevel level) {
        return jdbc.sql("SELECT coalesce(max(position), 0) + 1 FROM core.lessons WHERE course_level = :level")
                .param("level", level.name())
                .query(Integer.class)
                .single();
    }

    @Override
    public void insertLesson(CourseLevel level, int position, Lesson lesson, Instant now) {
        jdbc.sql("INSERT INTO core.lessons (slug, course_level, position, title, summary, duration_minutes,"
                        + " asset_class, content, status, version, updated_at) VALUES (:slug, :level, :position,"
                        + " :title, :summary, :duration, NULL, CAST(:content AS jsonb), 'DRAFT', 1, :now)")
                .param("slug", lesson.slug())
                .param("level", level.name())
                .param("position", position)
                .param("title", lesson.title())
                .param("summary", lesson.summary())
                .param("duration", lesson.durationMinutes())
                .param("content", contentOf(lesson))
                .param("now", utc(now))
                .update();
        linkGlossary(lesson);
    }

    @Override
    public boolean updateLesson(Lesson lesson, int expectedVersion, Instant now) {
        boolean isUpdated = jdbc.sql("UPDATE core.lessons SET title = :title, summary = :summary,"
                                + " duration_minutes = :duration, content = CAST(:content AS jsonb),"
                                + " version = version + 1, updated_at = :now"
                                + " WHERE slug = :slug AND version = :version")
                        .param("title", lesson.title())
                        .param("summary", lesson.summary())
                        .param("duration", lesson.durationMinutes())
                        .param("content", contentOf(lesson))
                        .param("now", utc(now))
                        .param("slug", lesson.slug())
                        .param("version", expectedVersion)
                        .update()
                == 1;
        if (isUpdated) {
            linkGlossary(lesson);
        }
        return isUpdated;
    }

    @Override
    public void setStatus(String slug, LessonStatus status, Instant now) {
        jdbc.sql("UPDATE core.lessons SET status = :status, updated_at = :now WHERE slug = :slug")
                .param("status", status.name())
                .param("now", utc(now))
                .param("slug", slug)
                .update();
    }

    @Override
    public Optional<String> neighbour(String slug, boolean isAbove) {
        String comparison = isAbove ? "<" : ">";
        String order = isAbove ? "DESC" : "ASC";
        return jdbc.sql("SELECT other.slug FROM core.lessons other JOIN core.lessons self"
                        + " ON self.course_level = other.course_level WHERE self.slug = :slug"
                        + " AND other.position " + comparison + " self.position"
                        + " ORDER BY other.position " + order + " LIMIT 1")
                .param("slug", slug)
                .query(String.class)
                .optional();
    }

    @Override
    public void swapPositions(String first, String second, Instant now) {
        // La contrainte d'unicité des rangs est vérifiée à la fin de la transaction (V50)
        jdbc.sql("UPDATE core.lessons target SET position = source.position, updated_at = :now"
                        + " FROM core.lessons source WHERE (target.slug, source.slug) IN ((:first, :second),"
                        + " (:second, :first))")
                .param("first", first)
                .param("second", second)
                .param("now", utc(now))
                .update();
    }

    @Override
    public List<EditableQuestion> questions(String slug) {
        return jdbc.sql("SELECT position, prompt, choices::text AS choices, answer_index, explanation, archived_at"
                        + " FROM core.quiz_questions WHERE lesson_slug = :slug ORDER BY position")
                .param("slug", slug)
                .query((row, number) -> new EditableQuestion(
                        row.getInt("position"),
                        new QuizQuestion(
                                row.getString("prompt"),
                                List.of(jsonMapper.readValue(row.getString("choices"), String[].class)),
                                row.getInt("answer_index"),
                                row.getString("explanation")),
                        instant(row, "archived_at")))
                .list();
    }

    @Override
    public int nextQuestionPosition(String slug) {
        return jdbc.sql("SELECT coalesce(max(position), 0) + 1 FROM core.quiz_questions WHERE lesson_slug = :slug")
                .param("slug", slug)
                .query(Integer.class)
                .single();
    }

    @Override
    public void insertQuestion(String slug, int position, QuizQuestion question) {
        jdbc.sql("INSERT INTO core.quiz_questions (lesson_slug, position, prompt, choices, answer_index, explanation)"
                        + " VALUES (:slug, :position, :prompt, CAST(:choices AS jsonb), :answer, :explanation)")
                .param("slug", slug)
                .param("position", position)
                .param("prompt", question.prompt())
                .param("choices", jsonMapper.writeValueAsString(question.choices()))
                .param("answer", question.answerIndex())
                .param("explanation", question.explanation())
                .update();
    }

    @Override
    public boolean archiveQuestion(String slug, int position, Instant now) {
        return jdbc.sql("UPDATE core.quiz_questions SET archived_at = :now"
                                + " WHERE lesson_slug = :slug AND position = :position AND archived_at IS NULL")
                        .param("now", utc(now))
                        .param("slug", slug)
                        .param("position", position)
                        .update()
                == 1;
    }

    @Override
    public List<EditableExercise> exercises(String slug) {
        return jdbc.sql("SELECT " + EXERCISE_COLUMNS
                        + " FROM core.exercises WHERE lesson_slug = :slug ORDER BY position")
                .param("slug", slug)
                .query((row, number) -> exerciseOf(row))
                .list();
    }

    @Override
    public Optional<EditableExercise> findExercise(String code) {
        return jdbc.sql("SELECT " + EXERCISE_COLUMNS + " FROM core.exercises WHERE code = :code")
                .param("code", code)
                .query((row, number) -> exerciseOf(row))
                .optional();
    }

    @Override
    public Set<String> exerciseCodes() {
        return new HashSet<>(
                jdbc.sql("SELECT code FROM core.exercises").query(String.class).list());
    }

    @Override
    public int nextExercisePosition(String slug) {
        return jdbc.sql("SELECT coalesce(max(position), 0) + 1 FROM core.exercises WHERE lesson_slug = :slug")
                .param("slug", slug)
                .query(Integer.class)
                .single();
    }

    @Override
    public void insertExercise(Exercise exercise, int position) {
        jdbc.sql("INSERT INTO core.exercises (code, lesson_slug, position, title, instructions, check_type,"
                        + " parameters, asset_class, simulator_label, simulator_path) VALUES (:code, :slug,"
                        + " :position, :title, :instructions, :check, CAST(:parameters AS jsonb), :assetClass,"
                        + " :label, :path)")
                .params(exerciseParameters(exercise))
                .param("position", position)
                .update();
    }

    @Override
    public void updateExercise(Exercise exercise) {
        jdbc.sql(
                        "UPDATE core.exercises SET title = :title, instructions = :instructions, check_type = :check,"
                                + " parameters = CAST(:parameters AS jsonb), asset_class = :assetClass,"
                                + " simulator_label = :label, simulator_path = :path WHERE code = :code AND lesson_slug = :slug")
                .params(exerciseParameters(exercise))
                .update();
    }

    @Override
    public void setExerciseArchivedAt(String code, Instant archivedAt) {
        jdbc.sql("UPDATE core.exercises SET archived_at = :archivedAt WHERE code = :code")
                .param("archivedAt", archivedAt == null ? null : utc(archivedAt))
                .param("code", code)
                .update();
    }

    /** Chaque terme renvoie à la première leçon qui le cite (CTX-03) : celle-ci, s'il n'en a pas. */
    private void linkGlossary(Lesson lesson) {
        jdbc.sql("UPDATE core.glossary_terms SET lesson_slug = :slug WHERE code IN (:codes) AND lesson_slug IS NULL")
                .param("slug", lesson.slug())
                .param("codes", lesson.glossaryCodes())
                .update();
    }

    private Map<String, Object> exerciseParameters(Exercise exercise) {
        Map<String, Object> parameters = new HashMap<>();
        parameters.put("code", exercise.code());
        parameters.put("slug", exercise.lessonSlug());
        parameters.put("title", exercise.title());
        parameters.put("instructions", exercise.instructions());
        parameters.put("check", exercise.check().name());
        parameters.put("parameters", jsonMapper.writeValueAsString(exercise.parameters()));
        parameters.put(
                "assetClass",
                exercise.assetClass() == null ? null : exercise.assetClass().name());
        parameters.put("label", exercise.simulatorLink().label());
        parameters.put("path", exercise.simulatorLink().path());
        return parameters;
    }

    private String contentOf(Lesson lesson) {
        return jsonMapper.writeValueAsString(AcademyContentMigration.contentOf(lesson));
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

    private EditableExercise exerciseOf(ResultSet row) throws SQLException {
        String assetClass = row.getString("asset_class");
        Exercise exercise = new Exercise(
                row.getString("code"),
                row.getString("lesson_slug"),
                row.getString("title"),
                row.getString("instructions"),
                ExerciseCheck.valueOf(row.getString("check_type")),
                jsonMapper.readValue(row.getString("parameters"), PARAMETERS),
                assetClass == null ? null : LessonAssetClass.valueOf(assetClass),
                new SimulatorLink(row.getString("simulator_label"), row.getString("simulator_path")));
        return new EditableExercise(exercise, row.getInt("position"), instant(row, "archived_at"));
    }

    private static LessonAssetClass assetClassOf(ResultSet row) throws SQLException {
        String assetClass = row.getString("asset_class");
        return assetClass == null ? null : LessonAssetClass.valueOf(assetClass);
    }

    private static Instant instant(ResultSet row, String column) throws SQLException {
        OffsetDateTime value = row.getObject(column, OffsetDateTime.class);
        return value == null ? null : value.toInstant();
    }

    /** Horodatages échangés en UTC explicite : aucune dépendance au fuseau de la machine (CLAUDE.md §3). */
    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
