package tn.esprit.floorlight.learning.application;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.learning.domain.BlockKind;
import tn.esprit.floorlight.learning.domain.CourseOutline;
import tn.esprit.floorlight.learning.domain.DaliEngine;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.Lesson;
import tn.esprit.floorlight.learning.domain.LessonBlock;
import tn.esprit.floorlight.learning.domain.LessonOutline;
import tools.jackson.databind.json.JsonMapper;

/**
 * Dali, l'assistant du site (EXT-84, ADR-062) : il cherche dans le corpus du dépôt (pages, fiches
 * des formules, décisions, jeux de données), le glossaire et les leçons publiées. Tout se calcule
 * ici, sans service extérieur : c'est aussi son repli, il marche toujours.
 */
@Service
public class DaliService {

    static final String CORPUS_RESOURCE = "dali/corpus.json";
    private static final String LESSON_PERMISSION = "academy:learn";
    private static final String GLOSSARY_SOURCE = "Le glossaire";

    private final GlossaryQueries glossary;
    private final AcademyQueries academy;
    private final List<Passage> corpus;

    record CorpusFile(List<Passage> entries) {}

    DaliService(GlossaryQueries glossary, AcademyQueries academy, JsonMapper jsonMapper) {
        this.glossary = glossary;
        this.academy = academy;
        this.corpus =
                List.copyOf(jsonMapper.readValue(bytes(), CorpusFile.class).entries());
    }

    /** La réponse à une question, parmi ce que les permissions du compte ouvrent. */
    public DaliEngine.Answer answer(String question, Set<String> permissions) {
        List<Passage> passages = new ArrayList<>(corpus);
        passages.addAll(glossaryPassages());
        passages.addAll(lessonPassages());
        return DaliEngine.answer(question, passages, permissions);
    }

    private List<Passage> glossaryPassages() {
        return glossary.allTerms().stream()
                .map(entry -> new Passage(
                        "glossary:" + entry.term().code(),
                        "GLOSSARY",
                        entry.term().term(),
                        entry.term().definition() + " Exemple : " + entry.term().example(),
                        entry.lessonSlug() == null ? "" : "/academy/lessons/" + entry.lessonSlug(),
                        GLOSSARY_SOURCE,
                        DaliEngine.EVERYONE))
                .toList();
    }

    /** Chaque leçon publiée : son résumé, puis ce qu'il faut retenir de chaque section. */
    private List<Passage> lessonPassages() {
        return academy.courses().stream()
                .map(CourseOutline::lessons)
                .flatMap(List::stream)
                .map(LessonOutline::slug)
                .map(slug -> academy.lesson(slug).placed().lesson())
                .map(DaliService::lessonPassage)
                .toList();
    }

    private static Passage lessonPassage(Lesson lesson) {
        String keyPoints = lesson.sections().stream()
                .flatMap(section -> section.blocks().stream())
                .filter(block -> block.kind() == BlockKind.KEY_POINT)
                .map(LessonBlock::text)
                .collect(Collectors.joining(" "));
        String headings =
                lesson.sections().stream().map(section -> section.heading()).collect(Collectors.joining(", "));
        return new Passage(
                "lesson:" + lesson.slug(),
                "LESSON",
                lesson.title(),
                (lesson.summary() + " " + keyPoints + " Sections : " + headings + ".").strip(),
                "/academy/lessons/" + lesson.slug(),
                "La leçon « " + lesson.title() + " »",
                LESSON_PERMISSION);
    }

    private static byte[] bytes() {
        try (InputStream input = DaliService.class.getClassLoader().getResourceAsStream(CORPUS_RESOURCE)) {
            if (input == null) {
                throw new IllegalStateException("Corpus de Dali introuvable : " + CORPUS_RESOURCE);
            }
            return input.readAllBytes();
        } catch (IOException exception) {
            throw new UncheckedIOException(exception);
        }
    }
}
