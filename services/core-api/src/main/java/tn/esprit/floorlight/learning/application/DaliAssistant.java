package tn.esprit.floorlight.learning.application;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.annotation.PreDestroy;
import java.time.Clock;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.learning.application.DaliService.Written;
import tn.esprit.floorlight.learning.domain.DaliEmbedder;
import tn.esprit.floorlight.learning.domain.DaliEngine;
import tn.esprit.floorlight.learning.domain.DaliEngine.Answer;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliEngine.Question;
import tn.esprit.floorlight.learning.domain.DaliLanguage;
import tn.esprit.floorlight.learning.domain.DaliRagPrompt;
import tn.esprit.floorlight.learning.domain.DaliRagPrompt.Checked;
import tn.esprit.floorlight.learning.domain.DaliRagPrompt.Turn;
import tn.esprit.floorlight.learning.domain.DaliReading;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.DaliRetrieval;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding.Intent;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding.Scope;
import tn.esprit.floorlight.learning.domain.DaliUnderstandingGuard;
import tn.esprit.floorlight.learning.domain.DaliWriter;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/**
 * Dali en assistant à génération augmentée par recherche (ADR-078) : il comprend le message dans
 * sa conversation, cherche large (par les mots et par le sens, parmi ce que le compte peut lire),
 * puis le modèle répond à partir des passages trouvés, vérifiés avant d'être montrés. Le moteur
 * d'ADR-074 reste le repli : modèle éteint, en panne, au bout de son quota ou hors des règles.
 */
@Service
public class DaliAssistant {

    private static final Logger LOGGER = LoggerFactory.getLogger(DaliAssistant.class);

    /** Les passages donnés au modèle pour répondre : cinq, pour tenir dans le quota par minute (D7). */
    static final int CANDIDATES = 5;
    /** La longueur de chaque classement avant leur fusion. */
    static final int PER_RANKING = 10;
    /** Les écrans d'un autre rôle proposés au modèle, par leur titre seul (D2). */
    static final int CLOSED_SCREENS = 3;
    /** Les deux pages qui présentent le site entier (« c'est quoi ce site ? », demande du 14/11/2026). */
    static final List<String> WHOLE_SITE_PAGES = List.of("page:/discover", "page:/about");

    /** Ce que la conversation transmet de la source d'une réponse sur les données du compte. */
    static final String PRIVATE_ANSWER = "vos données (non transmises)";

    private static final String DATA_PREFIX = "data:";
    private static final String QUESTION_KIND = "QUESTION";

    private final DaliService dali;
    private final DaliWriter writer;
    private final DaliEmbedder embedder;
    private final DaliPassageVectors vectors;
    private final DaliPersonalFacts personalFacts;
    private final DaliScreenFacts screenFacts;
    private final JsonMapper json;
    private final DaliAnswerCache cache;
    /** Les recherches menées en parallèle, chacune sur son fil virtuel (EXT-117). */
    private final ExecutorService searches = Executors.newVirtualThreadPerTaskExecutor();

    DaliAssistant(
            DaliService dali,
            DaliWriter writer,
            DaliEmbedder embedder,
            DaliPassageVectors vectors,
            DaliPersonalFacts personalFacts,
            DaliScreenFacts screenFacts,
            JsonMapper json,
            Clock clock) {
        this.dali = dali;
        this.writer = writer;
        this.embedder = embedder;
        this.vectors = vectors;
        this.personalFacts = personalFacts;
        this.screenFacts = screenFacts;
        this.json = json;
        this.cache = new DaliAnswerCache(clock);
    }

    /** Un message précédent, et l'identifiant du passage qui lui avait répondu (vide sinon). */
    public record Previous(String message, String answerSource) {}

    /** La réponse : sa nature, ses passages, et le texte rédigé par le modèle s'il y en a un. */
    public record Reply(Answer answer, Written written) {}

    /** Ce que rend la compréhension, avant sa vérification ({@link DaliUnderstanding#validated}). */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record UnderstandingJson(
            String language,
            String intent,
            String question,
            List<String> queries,
            String personal,
            String detail,
            List<String> options,
            String reply,
            String scope) {}

    /** Ce que rend la réponse, avant sa vérification ({@link DaliRagPrompt#checked}). */
    @JsonIgnoreProperties(ignoreUnknown = true)
    record AnswerJson(String status, String answer, List<Integer> cited, String restricted) {}

    /** Les vecteurs des passages se calculent dès le démarrage, à côté : la première question n'attend pas. */
    @EventListener(ApplicationReadyEvent.class)
    void prepareVectors() {
        vectors.refreshInBackground(searchable(dali.passages()));
    }

    /** Un passage que Dali est en train de lire : son titre et sa source, jamais son texte (EXT-117). */
    public record Reading(String title, String source) {}

    /** Les passages lus, montrés pendant que la réponse s'écrit ; le nombre montré au plus. */
    static final int READINGS_SHOWN = 3;

    public Reply ask(
            String message, String page, List<Previous> history, Set<String> permissions, UUID userId, String role) {
        return ask(message, page, history, permissions, userId, role, readings -> {});
    }

    /**
     * Même chose, en disant au fur et à mesure ce que Dali lit (EXT-117) : les passages trouvés,
     * dès la recherche finie, avant que la réponse soit rédigée et vérifiée.
     */
    public Reply ask(
            String message,
            String page,
            List<Previous> history,
            Set<String> permissions,
            UUID userId,
            String role,
            Consumer<List<Reading>> onReading) {
        Question asked = new Question(
                message, page, history.stream().map(Previous::message).toList());
        DaliReading reading = DaliReading.of(message, !history.isEmpty());
        // Garde-fous fixes, avant tout appel au modèle (D5)
        if (reading.isInjection()) {
            return fixed(Kind.REFUSED, reading.language());
        }
        if (reading.isAdvice()) {
            return fixed(Kind.NO_ADVICE, reading.language());
        }
        // Passer un ordre, ou la baisse de son portefeuille : une réponse exacte, sans le modèle (EXT-244)
        boolean isExact = reading.isOrderHowTo() || reading.personalTopic() == PersonalTopic.PORTFOLIO_MOVES;
        if (isExact || !writer.isEnabled()) {
            return engineAlone(asked, permissions, userId, role, Optional.empty());
        }
        List<Passage> all = dali.passages();
        // La première question d'une conversation, déjà répondue : tout de suite, sans le modèle (EXT-117)
        Optional<DaliAnswerCache.Key> key = history.isEmpty()
                ? Optional.of(
                        DaliAnswerCache.Key.of(message, page, reading.language().code(), permissions, role, all))
                : Optional.empty();
        Optional<Reply> kept = key.flatMap(cache::find);
        if (kept.isPresent()) {
            return kept.get();
        }
        Reply reply = understoodAndAnswered(
                message, page, history, permissions, userId, role, asked, reading, all, onReading);
        key.ifPresent(found -> cache.keep(found, reply));
        return reply;
    }

    private Reply understoodAndAnswered(
            String message,
            String page,
            List<Previous> history,
            Set<String> permissions,
            UUID userId,
            String role,
            Question asked,
            DaliReading reading,
            List<Passage> all,
            Consumer<List<Reading>> onReading) {
        List<Passage> readable = readableOf(all, permissions);
        vectors.refreshInBackground(searchable(all));
        List<Turn> turns = history.stream()
                .map(previous -> new Turn(previous.message(), titleOf(previous.answerSource(), readable)))
                .toList();
        Optional<DaliUnderstanding> understood = writer.write(DaliRagPrompt.understanding(message, turns, page, role))
                .flatMap(this::understandingOf);
        if (understood.isEmpty()) {
            return engineAlone(asked, permissions, userId, role, Optional.empty());
        }
        // Les erreurs de compréhension relevées le 17/11, corrigées sur le message même (EXT-149)
        DaliReading withConversation = reading.isFollowUp() && !history.isEmpty()
                ? reading.following(DaliReading.of(history.getLast().message(), false))
                : reading;
        DaliUnderstanding understanding = DaliUnderstandingGuard.corrected(understood.get(), withConversation);
        DaliLanguage language = understanding.language();
        return switch (understanding.intent()) {
            case SMALL_TALK -> greeting(understanding);
            case ADVICE -> fixed(Kind.NO_ADVICE, language);
            case INJECTION, OTHER_PERSON -> fixed(Kind.REFUSED, language);
            case OFF_TOPIC -> fixed(Kind.UNKNOWN, language);
            case PERSONAL -> personal(understanding, reading, userId, permissions);
            case AMBIGUOUS ->
                understanding.options().size() >= 2
                        ? clarify(understanding)
                        : searched(message, understanding, asked, all, readable, permissions, userId, role, onReading);
            case SITE, GENERAL ->
                searched(message, understanding, asked, all, readable, permissions, userId, role, onReading);
        };
    }

    private Reply searched(
            String message,
            DaliUnderstanding understanding,
            Question asked,
            List<Passage> all,
            List<Passage> readable,
            Set<String> permissions,
            UUID userId,
            String role,
            Consumer<List<Reading>> onReading) {
        List<String> queries = queriesOf(understanding);
        boolean isWholeSite = understanding.scope() == Scope.WHOLE_SITE;
        // En parallèle (EXT-117) : le sens de la question (ai-service) et les faits de l'écran ouvert
        // (base) pendant la recherche par les mots, qui ne les attend pas
        CompletableFuture<Optional<float[]>> meaningLater = CompletableFuture.supplyAsync(
                        () -> embedder.query(understanding.question()), searches)
                .exceptionally(failure -> withoutMeaning(failure));
        CompletableFuture<Optional<Passage>> screenLater = isWholeSite
                ? CompletableFuture.completedFuture(Optional.empty())
                : CompletableFuture.supplyAsync(() -> screenFacts.of(asked.page(), permissions), searches);
        List<Passage> closedScreens =
                understanding.intent() == Intent.SITE ? closedScreensOf(all, readable) : List.of();
        List<List<Passage>> byWords = wordRankings(queries, readable);
        List<List<Passage>> closedByWords = wordRankings(queries, closedScreens);
        Optional<float[]> meaning = meaningLater.join();
        List<Passage> found = DaliRetrieval.fused(withMeaning(byWords, meaning, readable), CANDIDATES);
        List<Passage> candidates = isWholeSite
                // Le site entier : Découvrir et À propos d'abord, jamais la page ouverte
                ? Stream.concat(sitePagesOf(readable).stream(), found.stream())
                        .distinct()
                        .toList()
                // L'instrument de la fiche ouverte d'abord (« what is this » sur /markets/GC)
                : Stream.concat(
                                screenLater.join().stream(),
                                DaliRetrieval.withOpenPage(found, readable, asked.page()).stream())
                        .toList();
        List<Passage> closed = understanding.intent() == Intent.SITE
                ? DaliRetrieval.fused(withMeaning(closedByWords, meaning, closedScreens), CLOSED_SCREENS)
                : List.of();
        // Ce que Dali lit, dit tout de suite : la réponse vérifiée suivra (EXT-117)
        onReading.accept(candidates.stream()
                .limit(READINGS_SHOWN)
                .map(passage -> new Reading(passage.title(), passage.source()))
                .toList());
        Optional<Checked> checked = writer.write(
                        DaliRagPrompt.answer(message, understanding, candidates, closed, asked.page(), role))
                .flatMap(text -> parsed(text, AnswerJson.class))
                .flatMap(reply -> DaliRagPrompt.checked(
                        reply.status(),
                        reply.answer(),
                        reply.cited(),
                        reply.restricted(),
                        message,
                        understanding,
                        candidates,
                        closed));
        if (checked.isEmpty()) {
            return engineAlone(asked, permissions, userId, role, Optional.of(understanding));
        }
        Checked answer = checked.get();
        DaliLanguage language = understanding.language();
        return switch (answer.status()) {
            case ANSWER ->
                new Reply(
                        new Answer(
                                Kind.ANSWER,
                                answer.cited().getFirst(),
                                answer.cited().subList(1, answer.cited().size()),
                                language,
                                List.of(),
                                PersonalTopic.NONE),
                        new Written(true, answer.text()));
            case GENERAL ->
                new Reply(
                        new Answer(Kind.GENERAL, null, List.of(), language, List.of(), PersonalTopic.NONE),
                        new Written(true, answer.text()));
            case RESTRICTED ->
                new Reply(
                        new Answer(
                                Kind.RESTRICTED,
                                null,
                                List.of(),
                                language,
                                List.of(answer.restricted()),
                                PersonalTopic.NONE),
                        Written.none());
            case UNKNOWN -> fixed(Kind.UNKNOWN, language);
        };
    }

    private static List<Passage> sitePagesOf(List<Passage> readable) {
        return WHOLE_SITE_PAGES.stream()
                .flatMap(id -> readable.stream().filter(passage -> passage.id().equals(id)))
                .toList();
    }

    /** Les classements à fusionner : par les mots pour chaque requête, par le sens pour la question. */
    /** Un classement par requête, par les mots. */
    private static List<List<Passage>> wordRankings(List<String> queries, List<Passage> passages) {
        if (passages.isEmpty()) {
            return List.of();
        }
        List<List<Passage>> rankings = new ArrayList<>();
        for (String query : queries) {
            rankings.add(DaliEngine.search(query, passages, PER_RANKING));
        }
        return rankings;
    }

    /** Les classements par les mots, puis celui par le sens quand ai-service l'a donné. */
    private List<List<Passage>> withMeaning(
            List<List<Passage>> byWords, Optional<float[]> meaning, List<Passage> passages) {
        List<List<Passage>> rankings = new ArrayList<>(byWords);
        meaning.ifPresent(vector -> rankings.add(DaliRetrieval.closest(vector, vectors.of(passages), PER_RANKING)));
        return rankings;
    }

    /** Le sens de la question n'a pas pu être calculé : la recherche par les mots suffit. */
    private static Optional<float[]> withoutMeaning(Throwable failure) {
        LOGGER.warn("sens de la question indisponible : {}", failure.getClass().getSimpleName());
        return Optional.empty();
    }

    @PreDestroy
    void stopSearches() {
        searches.close();
    }

    private static List<String> queriesOf(DaliUnderstanding understanding) {
        Set<String> queries = new LinkedHashSet<>();
        queries.add(understanding.question());
        queries.addAll(understanding.queries());
        return List.copyOf(queries);
    }

    /**
     * Le moteur d'ADR-074 seul (D6) : sur la question reformulée si le modèle l'a comprise, dans la
     * langue du message ; sinon sur le message tel quel.
     */
    private Reply engineAlone(
            Question asked,
            Set<String> permissions,
            UUID userId,
            String role,
            Optional<DaliUnderstanding> understanding) {
        Question question = understanding
                .map(understood -> new Question(understood.question(), asked.page(), asked.history()))
                .orElse(asked);
        Answer found = dali.answer(question, permissions, userId);
        Answer answer = understanding
                .map(understood -> new Answer(
                        found.kind(),
                        found.best(),
                        found.related(),
                        understood.language(),
                        found.options(),
                        found.personalTopic()))
                .orElse(found);
        return new Reply(answer, dali.written(question, answer, role));
    }

    private Reply personal(DaliUnderstanding understanding, DaliReading reading, UUID userId, Set<String> permissions) {
        PersonalTopic topic = understanding.personalTopic() != PersonalTopic.NONE
                ? understanding.personalTopic()
                : reading.personalTopic();
        DaliLanguage language = understanding.language();
        return personalFacts
                .about(topic, userId, permissions)
                .map(facts -> new Reply(
                        new Answer(Kind.PERSONAL, facts, List.of(), language, List.of(), topic), Written.none()))
                .orElseGet(() -> fixed(Kind.UNKNOWN, language));
    }

    private static Reply greeting(DaliUnderstanding understanding) {
        String reply = understanding.reply();
        boolean isShowable =
                !reply.isEmpty() && !reply.toLowerCase(Locale.ROOT).contains("http") && !reply.contains("<<<");
        return new Reply(
                new Answer(Kind.GREETING, null, List.of(), understanding.language(), List.of(), PersonalTopic.NONE),
                isShowable ? new Written(true, reply) : Written.none());
    }

    /** Les sens possibles d'un message vague, tels que le modèle les a écrits : chacun est une question. */
    private static Reply clarify(DaliUnderstanding understanding) {
        List<Passage> options = IntStream.range(0, understanding.options().size())
                .mapToObj(index -> new Passage(
                        "question:" + (index + 1),
                        QUESTION_KIND,
                        understanding.options().get(index),
                        "",
                        "",
                        "",
                        DaliEngine.EVERYONE))
                .toList();
        return new Reply(
                new Answer(Kind.CLARIFY, null, List.of(), understanding.language(), options, PersonalTopic.NONE),
                Written.none());
    }

    private static Reply fixed(Kind kind, DaliLanguage language) {
        return new Reply(new Answer(kind, null, List.of(), language, List.of(), PersonalTopic.NONE), Written.none());
    }

    private Optional<DaliUnderstanding> understandingOf(String text) {
        return parsed(text, UnderstandingJson.class)
                .flatMap(reply -> DaliUnderstanding.validated(
                        reply.language(),
                        reply.intent(),
                        reply.question(),
                        reply.queries(),
                        reply.personal(),
                        reply.detail(),
                        reply.options(),
                        reply.reply(),
                        reply.scope()));
    }

    /** L'objet JSON de la réponse du modèle, sans ce qui l'entoure parfois (bloc de code, raisonnement). */
    private <T> Optional<T> parsed(String text, Class<T> type) {
        int start = text.indexOf('{');
        int end = text.lastIndexOf('}');
        if (start < 0 || end <= start) {
            return Optional.empty();
        }
        try {
            return Optional.ofNullable(json.readValue(text.substring(start, end + 1), type));
        } catch (JacksonException unreadable) {
            // Une réponse illisible : Dali passe à son repli (D6)
            return Optional.empty();
        }
    }

    /** Le titre du passage qui avait répondu, s'il est lisible ; les données du compte ne partent pas. */
    private static String titleOf(String answerSource, List<Passage> readable) {
        if (answerSource == null || answerSource.isBlank()) {
            return "";
        }
        if (answerSource.startsWith(DATA_PREFIX)) {
            return PRIVATE_ANSWER;
        }
        return readable.stream()
                .filter(passage -> passage.id().equals(answerSource))
                .map(Passage::title)
                .findFirst()
                .orElse("");
    }

    private static List<Passage> readableOf(List<Passage> all, Set<String> permissions) {
        return searchable(all).stream()
                .filter(passage -> passage.isReadableWith(permissions))
                .toList();
    }

    /** Les écrans et parties du guide d'un autre rôle : leur titre seul ira au modèle (D2). */
    private static List<Passage> closedScreensOf(List<Passage> all, List<Passage> readable) {
        return searchable(all).stream()
                .filter(passage -> "PAGE".equals(passage.kind()) || "GUIDE".equals(passage.kind()))
                .filter(passage -> !readable.contains(passage))
                .toList();
    }

    /** Tout sauf les pages du visiteur non connecté : Dali ne parle qu'à un compte connecté. */
    private static List<Passage> searchable(List<Passage> all) {
        return all.stream()
                .filter(passage -> !DaliEngine.VISITOR.equals(passage.audience()))
                .toList();
    }
}
