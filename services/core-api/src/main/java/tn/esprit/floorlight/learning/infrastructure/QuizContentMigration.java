package tn.esprit.floorlight.learning.infrastructure;

import java.sql.PreparedStatement;
import java.sql.SQLException;
import org.flywaydb.core.api.MigrationVersion;
import org.flywaydb.core.api.migration.Context;
import org.flywaydb.core.api.migration.JavaMigration;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.LessonQuiz;
import tn.esprit.floorlight.learning.domain.QuizQuestion;
import tools.jackson.databind.json.JsonMapper;

/**
 * Migration V42 (ADR-023 D8) : charge les quiz des leçons, écrits avec elles dans
 * {@code resources/academy/*.json} et déjà vérifiés (au moins 5 questions expliquées par leçon).
 */
@Component
class QuizContentMigration implements JavaMigration {

    private static final MigrationVersion VERSION = MigrationVersion.fromVersion("42");

    private final JsonMapper jsonMapper = JsonMapper.builder().build();

    @Override
    public MigrationVersion getVersion() {
        return VERSION;
    }

    @Override
    public String getDescription() {
        return "quiz de l'Académie";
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
        try (PreparedStatement statement = context.getConnection()
                .prepareStatement(
                        "INSERT INTO core.quiz_questions (lesson_slug, position, prompt, choices, answer_index, explanation)"
                                + " VALUES (?, ?, ?, CAST(? AS jsonb), ?, ?)")) {
            for (LessonQuiz quiz : AcademyContentFiles.load(jsonMapper).quizzes()) {
                for (int index = 0; index < quiz.questions().size(); index++) {
                    QuizQuestion question = quiz.questions().get(index);
                    statement.setString(1, quiz.lessonSlug());
                    statement.setInt(2, index + 1);
                    statement.setString(3, question.prompt());
                    statement.setString(4, jsonMapper.writeValueAsString(question.choices()));
                    statement.setInt(5, question.answerIndex());
                    statement.setString(6, question.explanation());
                    statement.addBatch();
                }
            }
            statement.executeBatch();
        }
    }
}
