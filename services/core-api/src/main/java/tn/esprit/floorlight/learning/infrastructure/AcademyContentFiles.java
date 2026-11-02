package tn.esprit.floorlight.learning.infrastructure;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.zip.CRC32;
import tn.esprit.floorlight.learning.domain.AcademyContent;
import tn.esprit.floorlight.learning.domain.Course;
import tn.esprit.floorlight.learning.domain.CourseLevel;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonAssetClass;
import tn.esprit.floorlight.learning.domain.LessonDiagram;
import tn.esprit.floorlight.learning.domain.LessonQuiz;
import tn.esprit.floorlight.learning.domain.LessonSection;
import tn.esprit.floorlight.learning.domain.QuizQuestion;
import tn.esprit.floorlight.learning.domain.SimulatorLink;
import tools.jackson.databind.json.JsonMapper;

/**
 * Les fichiers du contenu de l'Académie ({@code resources/academy/*.json}, ADR-023 D1), un par
 * parcours et dans l'ordre des parcours. Chaque leçon y est écrite avec son quiz.
 */
final class AcademyContentFiles {

    static final List<String> FILES =
            List.of("academy/debutant.json", "academy/intermediaire.json", "academy/avance.json");

    record LessonFile(
            String slug,
            String title,
            String summary,
            int durationMinutes,
            LessonAssetClass assetClass,
            List<String> skills,
            List<String> glossaryCodes,
            List<LessonSection> sections,
            LessonDiagram diagram,
            SimulatorLink simulatorLink,
            List<QuizQuestion> quiz) {

        Lesson toLesson() {
            return new Lesson(
                    slug,
                    title,
                    summary,
                    durationMinutes,
                    assetClass,
                    skills,
                    glossaryCodes,
                    sections,
                    diagram,
                    simulatorLink);
        }

        LessonQuiz toQuiz() {
            return new LessonQuiz(slug, quiz);
        }
    }

    record CourseFile(CourseLevel level, String title, String summary, List<LessonFile> lessons) {

        Course toCourse() {
            return new Course(
                    level,
                    title,
                    summary,
                    lessons.stream().map(LessonFile::toLesson).toList());
        }
    }

    /** Le contenu lu et vérifié, avec le quiz de chaque leçon. */
    record LoadedContent(AcademyContent content, List<LessonQuiz> quizzes) {}

    private AcademyContentFiles() {}

    static LoadedContent load(JsonMapper jsonMapper) {
        List<CourseFile> files =
                FILES.stream().map(file -> read(jsonMapper, file)).toList();
        AcademyContent content =
                new AcademyContent(files.stream().map(CourseFile::toCourse).toList());
        List<LessonQuiz> quizzes = files.stream()
                .flatMap(file -> file.lessons().stream())
                .map(LessonFile::toQuiz)
                .toList();
        return new LoadedContent(content, quizzes);
    }

    /** Somme de contrôle des fichiers : une migration déjà passée échoue si on les modifie après coup. */
    static int checksum() {
        CRC32 crc = new CRC32();
        for (String file : FILES) {
            crc.update(bytes(file));
        }
        return (int) crc.getValue();
    }

    private static CourseFile read(JsonMapper jsonMapper, String file) {
        return jsonMapper.readValue(bytes(file), CourseFile.class);
    }

    private static byte[] bytes(String file) {
        try (InputStream input = AcademyContentFiles.class.getClassLoader().getResourceAsStream(file)) {
            if (input == null) {
                throw new IllegalStateException("Fichier de contenu introuvable : " + file);
            }
            return input.readAllBytes();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
