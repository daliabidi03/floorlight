package tn.esprit.floorlight.learning.application;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.learning.domain.BlockKind;
import tn.esprit.floorlight.learning.domain.CourseOutline;
import tn.esprit.floorlight.learning.domain.DaliEngine;
import tn.esprit.floorlight.learning.domain.DaliEngine.Answer;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliEngine.Question;
import tn.esprit.floorlight.learning.domain.DaliPrompt;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.DaliWriter;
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
    private final DaliPersonalFacts personalFacts;
    private final DaliWriter writer;
    private final List<Passage> corpus;

    record CorpusFile(List<Passage> entries) {}

    DaliService(
            GlossaryQueries glossary,
            AcademyQueries academy,
            DaliPersonalFacts personalFacts,
            DaliWriter writer,
            JsonMapper jsonMapper) {
        this.glossary = glossary;
        this.academy = academy;
        this.personalFacts = personalFacts;
        this.writer = writer;
        this.corpus =
                List.copyOf(jsonMapper.readValue(bytes(), CorpusFile.class).entries());
    }

    /**
     * La réponse à une question, parmi ce que les permissions du compte ouvrent. Une question sur
     * ses propres données (« combien vaut mon portefeuille ») est lue pour ce compte seul, et
     * seulement si sa permission l'ouvre (vérifié ici, côté serveur).
     */
    public Answer answer(Question question, Set<String> permissions, UUID userId) {
        Answer answer = DaliEngine.answer(question, passages(), permissions);
        if (answer.kind() != Kind.PERSONAL) {
            return answer;
        }
        return personalFacts
                .about(answer.personalTopic(), userId, permissions)
                .map(facts -> new Answer(
                        Kind.PERSONAL, facts, List.of(), answer.language(), List.of(), answer.personalTopic()))
                .orElseGet(() ->
                        new Answer(Kind.UNKNOWN, null, List.of(), answer.language(), List.of(), PersonalTopic.NONE));
    }

    /** Tous les passages cherchables : le corpus du dépôt, le glossaire et les leçons publiées. */
    public List<Passage> passages() {
        List<Passage> passages = new ArrayList<>(corpus);
        passages.addAll(glossaryPassages());
        passages.addAll(lessonPassages());
        return passages;
    }

    /** La réponse courte rédigée par le modèle, ou rien : le moteur du site répond alors seul. */
    public record Written(boolean isModel, String text) {

        static Written none() {
            return new Written(false, "");
        }
    }

    /**
     * La réponse reformulée par le modèle de rédaction (ADR-074), seulement pour une réponse tirée
     * de nos contenus : il reçoit la question et les passages cités, jamais les données du compte.
     * Éteint, lent, en panne ou hors des règles : rien.
     */
    public Written written(Question question, Answer answer) {
        return written(question, answer, "");
    }

    /** Même chose, avec le rôle de la personne pour adapter la formulation (jamais ses données). */
    public Written written(Question question, Answer answer, String role) {
        if (answer.kind() != Kind.ANSWER || !writer.isEnabled()) {
            return Written.none();
        }
        List<Passage> cited = new ArrayList<>();
        cited.add(answer.best());
        cited.addAll(answer.related());
        return writer.write(DaliPrompt.of(question.text(), answer.language(), cited, role, question.page()))
                .flatMap(text -> DaliPrompt.checked(text, evidenceOf(question, cited)))
                .map(text -> new Written(true, text))
                .orElseGet(Written::none);
    }

    /** Ce que la réponse du modèle a le droit de dire : la question et les passages cités. */
    private static String evidenceOf(Question question, List<Passage> cited) {
        return question.text() + " "
                + cited.stream()
                        .map(passage -> passage.title() + " " + passage.text())
                        .collect(Collectors.joining(" "));
    }

    private List<Passage> glossaryPassages() {
        return glossary.allTerms().stream()
                .map(entry -> new Passage(
                        "glossary:" + entry.term().code(),
                        "GLOSSARY",
                        entry.term().term(),
                        // Le code du terme est son nom anglais (« overfitting ») : Dali le comprend aussi
                        entry.term().definition() + " Exemple : " + entry.term().example() + " En anglais : "
                                + entry.term().code().replace('-', ' ') + ".",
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
