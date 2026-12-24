package tn.esprit.floorlight.learning.domain;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;

/**
 * Le moteur de Dali, l'assistant du site (EXT-84, EXT-103, ADR-062, ADR-074) : il comprend la
 * question (langue, fautes, intention), puis cherche dans nos propres contenus le passage qui y
 * répond, avec sa source. Sans modèle de langue ni service externe : rien n'est inventé, il dit
 * quand il ne sait pas, demande une précision quand la question est ambiguë, refuse le conseil en
 * investissement et les instructions glissées dans la question, et ne lit que ce que le compte a le
 * droit de voir. C'est aussi le repli qui marche toujours quand le modèle de rédaction est absent.
 */
public final class DaliEngine {

    /** Ce que rend Dali. */
    public enum Kind {
        ANSWER,
        UNKNOWN,
        NO_ADVICE,
        REFUSED,
        GREETING,
        CLARIFY,
        PERSONAL,
        /** La réponse est dans un écran que ce rôle n'ouvre pas : Dali le dit, sans rien en montrer. */
        RESTRICTED,
        /** Une question de finance générale que le site ne couvre pas : réponse sans source du site (ADR-078). */
        GENERAL
    }

    /** Un passage cherchable : sa sorte, son titre, son texte, son lien et qui peut le lire. */
    public record Passage(
            String id, String kind, String title, String text, String link, String source, String audience) {

        /**
         * Qui peut lire le passage : tout compte connecté ({@link #EVERYONE}), ou qui a la permission
         * de l'écran. Un écran ouvert par l'une de plusieurs permissions (« Mes analyses », l'Arène)
         * les sépare par « | » (EXT-124) : l'une suffit.
         */
        public boolean isReadableWith(Set<String> permissions) {
            if (EVERYONE.equals(audience)) {
                return true;
            }
            for (String permission : audience.split("\\|")) {
                if (permissions.contains(permission)) {
                    return true;
                }
            }
            return false;
        }
    }

    /** Une question, la page ouverte (vide si aucune) et les questions précédentes de la conversation. */
    public record Question(String text, String page, List<String> history) {

        public Question {
            page = page == null ? "" : page;
            history = history == null ? List.of() : List.copyOf(history);
        }

        public static Question alone(String text) {
            return new Question(text, "", List.of());
        }
    }

    /**
     * La réponse : sa nature, le passage qui répond, les passages voisins, la langue de la question,
     * les choix d'une question de précision, et les données propres au compte qu'elle demande.
     */
    public record Answer(
            Kind kind,
            Passage best,
            List<Passage> related,
            DaliLanguage language,
            List<Passage> options,
            PersonalTopic personalTopic) {

        static Answer of(Kind kind, DaliLanguage language) {
            return new Answer(kind, null, List.of(), language, List.of(), PersonalTopic.NONE);
        }
    }

    /** Un passage lisible par tous les comptes. */
    public static final String EVERYONE = "ALL";

    /** Une page du visiteur non connecté : jamais lue par Dali, qui répond à un compte connecté. */
    public static final String VISITOR = "VISITOR";

    /** Le passage du guide qui dit comment passer un ordre. */
    static final String ORDER_STEPS_ID = "guide:5";

    static final double MIN_COVERAGE = 0.5;

    /** Un mot qu'aucun contenu ne connaît (« Pérou ») signale une question hors du site. */
    static final double MIN_COVERAGE_WITH_UNKNOWN_WORD = 0.75;

    static final int MAX_RELATED = 3;
    static final int MAX_OPTIONS = 3;
    /** Il faut au moins ce nombre de titres pour qu'un mot seul soit ambigu (« risque »). */
    static final int MIN_AMBIGUOUS_TITLES = 3;

    private static final double TITLE_WEIGHT = 3.0;
    private static final double TEXT_WEIGHT = 1.0;
    private static final double HISTORY_WEIGHT = 0.5;
    private static final double EXACT_TITLE_BONUS = 5.0;
    /** Le titre commence par le mot demandé : « VaR (Value at Risk) » pour « la VaR ». */
    private static final double TITLE_START_BONUS = 2.0;

    private static final double DEFINITION_GLOSSARY_BONUS = 3.0;
    /** Une question de chemin (« où », « comment je ») : les écrans et le guide d'abord. */
    private static final double NAVIGATION_BONUS = 4.0;
    /** Un passage de l'écran ouvert passe devant à score voisin. */
    private static final double CURRENT_PAGE_BONUS = 1.0;
    /** « Comment est calculé » : la fiche de la formule d'abord. */
    private static final double CALCULATION_FORMULA_BONUS = 3.0;

    private static final String FORMULA = "FORMULA";
    private static final String DECISION = "DECISION";
    private static final double DEFINITION_DECISION_PENALTY = 3.0;

    /**
     * Les mots d'une suite qui demande une variante du sujet précédent : « et la version Monte
     * Carlo ? » après la VaR paramétrique demande la VaR Monte Carlo, pas un autre Monte Carlo (AUD-08).
     */
    private static final Set<String> VARIANT_WORDS = Set.of("version", "variante", "variant");

    private static final Pattern WHERE =
            Pattern.compile("^ou |\\bou (se trouve|sont|est|je|trouver|voir)\\b|\\bwhere\\b|\\bwin\\b|nal9a|nalka");

    /** Les verbes d'une question de chemin : ils disent l'action, pas ce qu'on cherche. */
    private static final Set<String> ACTION_WORDS = Set.of(
            "changer",
            "modifier",
            "activer",
            "desactiver",
            "regler",
            "ouvrir",
            "aller",
            "acceder",
            "trouver",
            "voir",
            "vois",
            "voit",
            "consulter",
            "gerer",
            "sont",
            "se",
            "trouve");

    /** Les mots d'une question de calcul : « calculé », « computed », « yet7seb » (ramené à « calcule »). */
    private static final Set<String> CALCULATION_WORDS =
            Set.of("calcul", "calcule", "calculee", "calcules", "calculer", "compute", "formule", "formula");

    private static final int STEM_LENGTH = 6;
    private static final int MIN_WORD_LENGTH = 3;
    private static final int MIN_STEM_LENGTH = 4;
    /** Une faute de frappe : une lettre de différence à partir de 4 lettres, deux à partir de 8. */
    private static final int ONE_TYPO_LENGTH = 4;

    private static final int TWO_TYPOS_LENGTH = 8;

    private static final String GLOSSARY = "GLOSSARY";
    private static final String PAGE = "PAGE";
    private static final String GUIDE = "GUIDE";
    private static final Pattern PATH_PARAMETER = Pattern.compile(":[A-Za-z]+");

    /** Les terminaisons retirées avant de comparer (« passer », « passe » → « pass »). */
    private static final List<String> SUFFIXES = List.of(
            "ements", "ement", "ations", "ation", "euses", "euse", "eurs", "eur", "ees", "ee", "es", "er", "ez", "e",
            "s", "x");

    /** Les mots qui ne disent rien de ce qu'on cherche. */
    private static final Set<String> FILLERS = Set.of(
            "est",
            "quoi",
            "que",
            "qui",
            "les",
            "des",
            "une",
            "aux",
            "pour",
            "dans",
            "sur",
            "avec",
            "par",
            "comment",
            "pourquoi",
            "quel",
            "quelle",
            "quels",
            "quelles",
            "signifie",
            "veut",
            "dire",
            "explique",
            "expliquez",
            "moi",
            "peux",
            "pouvez",
            "vous",
            "faire",
            "fait",
            "dali",
            "floorlight",
            "trouve",
            "trouver",
            "voir",
            "page",
            "cette",
            "ces",
            "cet",
            "son",
            "sa",
            "ses",
            "mon",
            "ma",
            "mes",
            "leur",
            "leurs",
            "sont",
            "etre",
            "ont",
            "avoir",
            "peut",
            "peuvent",
            "doit",
            "faut",
            "sert",
            "servent",
            "elle",
            "il",
            "ils",
            "on",
            "ou",
            "et",
            "un",
            "le",
            "la",
            "de",
            "du",
            "en",
            "au",
            "ce",
            "se",
            "je",
            "tu",
            "pas",
            "ici",
            "version",
            "veux",
            "voudrais",
            "aimerais",
            "comprends",
            "comprend",
            "graphique",
            "ecran",
            "chiffre",
            "combien",
            "definition",
            "definir",
            "nos",
            "notre",
            "votre",
            "vos",
            "bien",
            "plus",
            "moins",
            "tres",
            "aussi",
            "puis",
            "suis",
            "ai");

    private DaliEngine() {}

    /** La réponse à une question, parmi les passages que les permissions du compte ouvrent. */
    public static Answer answer(Question question, List<Passage> passages, Set<String> permissions) {
        DaliReading reading = readingOf(question);
        DaliLanguage language = reading.language();
        if (reading.isInjection()) {
            return Answer.of(Kind.REFUSED, language);
        }
        if (reading.isAdvice()) {
            return Answer.of(Kind.NO_ADVICE, language);
        }
        if (reading.isGreeting()) {
            return Answer.of(Kind.GREETING, language);
        }
        if (reading.personalTopic() != PersonalTopic.NONE) {
            return new Answer(Kind.PERSONAL, null, List.of(), language, List.of(), reading.personalTopic());
        }
        List<Passage> readable = passages.stream()
                .filter(passage -> passage.isReadableWith(permissions))
                .toList();
        if (reading.isOrderHowTo()) {
            Optional<Answer> steps = orderSteps(passages, readable, language);
            if (steps.isPresent()) {
                return steps.get();
            }
        }
        Index index = Index.of(readable);
        Set<String> asked = index.stemsOfQuestion(topicWords(reading));
        if (reading.isPageContext() && !question.page().isEmpty()) {
            Optional<Answer> aboutPage = aboutPage(question.page(), readable, asked, index, reading);
            if (aboutPage.isPresent()) {
                return aboutPage.get();
            }
        }
        if (asked.isEmpty() && reading.isFollowUp()) {
            // « and how is it computed? » : « it », c'est le sujet de la question précédente
            asked = previousSubject(question, index);
        }
        if (asked.isEmpty()) {
            return Answer.of(Kind.UNKNOWN, language);
        }
        Optional<List<Passage>> ambiguous = ambiguity(asked, reading, index);
        if (ambiguous.isPresent()) {
            return new Answer(Kind.CLARIFY, null, List.of(), language, ambiguous.get(), PersonalTopic.NONE);
        }
        // La conversation aide une suite d'un seul mot (« et le put ? ») ; une suite qui se suffit
        // (« w el take profit ») se cherche seule
        Set<String> remembered = new HashSet<>(index.stemsOfQuestion(intentWords(reading)));
        if (reading.isFollowUp() && asked.size() == 1) {
            remembered.addAll(historyStems(question.history(), index));
        }
        Set<String> subject = Set.of();
        if (isVariant(reading) && !question.history().isEmpty()) {
            Set<String> variant = new LinkedHashSet<>(asked);
            variant.removeAll(index.stemsOfQuestion(List.copyOf(VARIANT_WORDS)));
            if (!variant.isEmpty()) {
                asked = variant;
                subject = previousSubject(question, index);
                remembered.addAll(subject);
            }
        }
        List<Scored> ranked = ranked(asked, remembered, subject, reading, question.page(), index);
        if (ranked.isEmpty() && !question.history().isEmpty()) {
            remembered.addAll(historyStems(question.history(), index));
            ranked = ranked(asked, remembered, subject, reading, question.page(), index);
        }
        if (ranked.isEmpty()) {
            return restrictedOrUnknown(reading, question.page(), passages, readable, language);
        }
        if (isWhere(reading)) {
            ranked = placesFirst(ranked);
        }
        List<Passage> related =
                ranked.stream().skip(1).limit(MAX_RELATED).map(Scored::passage).toList();
        return new Answer(Kind.ANSWER, ranked.getFirst().passage(), related, language, List.of(), PersonalTopic.NONE);
    }

    /**
     * « Kifech nechri action ? » : les étapes d'un ordre, avec le lien vers Trader, pas la définition
     * d'une action. Un rôle qui n'ouvre pas Trader l'apprend.
     */
    private static Optional<Answer> orderSteps(List<Passage> passages, List<Passage> readable, DaliLanguage language) {
        return passages.stream()
                .filter(passage -> ORDER_STEPS_ID.equals(passage.id()))
                .findFirst()
                .map(steps -> readable.contains(steps)
                        ? new Answer(Kind.ANSWER, steps, List.of(), language, List.of(), PersonalTopic.NONE)
                        : new Answer(Kind.RESTRICTED, null, List.of(), language, List.of(steps), PersonalTopic.NONE));
    }

    private record Scored(Passage passage, double score) {}

    /**
     * La recherche par les mots seule (ADR-078 D2) : les passages qui répondent le mieux à une
     * requête déjà comprise (reformulée par le modèle), du meilleur au moins bon. Les passages
     * donnés sont déjà ceux que le compte peut lire.
     */
    public static List<Passage> search(String query, List<Passage> readable, int limit) {
        DaliReading reading = DaliReading.of(query, false);
        Index index = Index.of(readable);
        Set<String> asked = index.stemsOfQuestion(topicWords(reading));
        if (asked.isEmpty()) {
            return List.of();
        }
        return ranked(asked, Set.of(), reading, "", index).stream()
                .limit(limit)
                .map(Scored::passage)
                .toList();
    }

    /**
     * Rien dans ce que le compte peut lire : si la réponse est dans un écran réservé à un autre rôle,
     * Dali le dit (son titre seulement, jamais son contenu) plutôt qu'un « je ne sais pas » ; sinon,
     * il ne sait pas. Le droit reste vérifié ici, côté serveur.
     */
    private static Answer restrictedOrUnknown(
            DaliReading reading, String page, List<Passage> passages, List<Passage> readable, DaliLanguage language) {
        List<Passage> closed = passages.stream()
                .filter(passage -> PAGE.equals(passage.kind()) || GUIDE.equals(passage.kind()))
                .filter(passage -> !VISITOR.equals(passage.audience()))
                .filter(passage -> !readable.contains(passage))
                .toList();
        if (closed.isEmpty()) {
            return Answer.of(Kind.UNKNOWN, language);
        }
        Index closedIndex = Index.of(closed);
        Set<String> closedAsked = closedIndex.stemsOfQuestion(topicWords(reading));
        if (closedAsked.isEmpty()) {
            return Answer.of(Kind.UNKNOWN, language);
        }
        List<Scored> ranked = ranked(closedAsked, Set.of(), reading, page, closedIndex);
        return ranked.isEmpty()
                ? Answer.of(Kind.UNKNOWN, language)
                : new Answer(
                        Kind.RESTRICTED,
                        null,
                        List.of(),
                        language,
                        List.of(ranked.getFirst().passage()),
                        PersonalTopic.NONE);
    }

    /** « Où », « where », « win » : la question demande un endroit. */
    private static boolean isWhere(DaliReading reading) {
        return WHERE.matcher(String.join(" ", reading.words())).find();
    }

    /** Pour un endroit, un écran ou une section du guide passe avant une définition. */
    private static List<Scored> placesFirst(List<Scored> ranked) {
        // Une page qu'on peut ouvrir (« Arène ») avant une page à paramètre (« un concours »)
        List<Scored> places = ranked.stream()
                .filter(scored -> PAGE.equals(scored.passage().kind())
                        || GUIDE.equals(scored.passage().kind()))
                .sorted(Comparator.comparing(
                        (Scored scored) -> scored.passage().link().isEmpty()))
                .toList();
        List<Scored> others =
                ranked.stream().filter(scored -> !places.contains(scored)).toList();
        List<Scored> ordered = new ArrayList<>(places);
        ordered.addAll(others);
        return ordered;
    }

    private static DaliReading readingOf(Question question) {
        DaliReading reading =
                DaliReading.of(question.text(), !question.history().isEmpty());
        return reading.isFollowUp()
                ? reading.following(DaliReading.of(question.history().getLast(), false))
                : reading;
    }

    /**
     * Dans « où changer ma devise » ou « comment est calculé le score », « changer » et « calculé »
     * disent ce qu'on veut faire, pas ce qu'on cherche : ils ne comptent pas dans la part des mots
     * retrouvés, mais départagent encore à poids réduit (« activer » la 2FA mène au profil).
     */
    private static boolean isIntentWord(DaliReading reading, String word) {
        return reading.isNavigation() && ACTION_WORDS.contains(word)
                || reading.isCalculation() && CALCULATION_WORDS.contains(word);
    }

    private static List<String> topicWords(DaliReading reading) {
        return reading.frenchWords().stream()
                .filter(word -> !isIntentWord(reading, word))
                .toList();
    }

    private static List<String> intentWords(DaliReading reading) {
        return reading.frenchWords().stream()
                .filter(word -> isIntentWord(reading, word))
                .toList();
    }

    /** « C'est quoi cette page ? » : la page ouverte, puis la section du guide qui la décrit. */
    private static Optional<Answer> aboutPage(
            String page, List<Passage> readable, Set<String> asked, Index index, DaliReading reading) {
        Optional<Passage> screen = readable.stream()
                .filter(passage -> PAGE.equals(passage.kind()) && matchesPage(passage.id(), page))
                .max(Comparator.comparingInt(passage -> passage.id().length()));
        if (screen.isEmpty()) {
            return Optional.empty();
        }
        List<Passage> related = new ArrayList<>();
        readable.stream()
                .filter(passage -> GUIDE.equals(passage.kind())
                        && !passage.link().isEmpty()
                        && !"/".equals(passage.link())
                        && page.startsWith(passage.link()))
                .max(Comparator.comparingInt(passage -> passage.link().length()))
                .ifPresent(related::add);
        if (!asked.isEmpty()) {
            ranked(asked, Set.of(), reading, page, index).stream()
                    .map(Scored::passage)
                    .filter(passage -> !passage.equals(screen.get()) && !related.contains(passage))
                    .limit(MAX_RELATED - related.size())
                    .forEach(related::add);
        }
        return Optional.of(new Answer(
                Kind.ANSWER, screen.get(), List.copyOf(related), reading.language(), List.of(), PersonalTopic.NONE));
    }

    /** « page:/portfolios/:portfolioId » couvre « /portfolios/3f… ». */
    static boolean matchesPage(String pageId, String page) {
        String pattern = pageId.substring(PAGE.length() + 1);
        String regex = PATH_PARAMETER.matcher(Pattern.quote(pattern)).replaceAll("\\\\E[^/]+\\\\Q");
        return page.split("[?#]")[0].matches(regex);
    }

    /**
     * Un mot seul, sans forme de question, que trois titres au moins contiennent et dont aucun ne
     * fait le titre exact : Dali demande lequel (« risque » : VaR, feu de risque, limite…).
     */
    private static Optional<List<Passage>> ambiguity(Set<String> asked, DaliReading reading, Index index) {
        if (asked.size() != 1 || reading.isDefinition() || reading.isNavigation() || reading.isFollowUp()) {
            return Optional.empty();
        }
        String stem = asked.iterator().next();
        List<Passage> titled = index.passages().stream()
                .filter(passage -> index.titleStems(passage).contains(stem))
                .toList();
        boolean hasOwnTitle =
                titled.stream().anyMatch(passage -> index.titleStems(passage).equals(asked));
        long glossaryTitles = titled.stream()
                .filter(passage -> GLOSSARY.equals(passage.kind()))
                .count();
        // Un seul terme du glossaire porte ce mot (« RSI ») : c'est lui qu'on demande
        if (hasOwnTitle || glossaryTitles == 1 || titled.size() < MIN_AMBIGUOUS_TITLES) {
            return Optional.empty();
        }
        Map<String, Passage> byTitle = new java.util.LinkedHashMap<>();
        titled.stream()
                .sorted(Comparator.comparing((Passage passage) -> !GLOSSARY.equals(passage.kind()))
                        .thenComparingInt(passage -> passage.title().length()))
                .forEach(passage -> byTitle.putIfAbsent(passage.title().toLowerCase(java.util.Locale.ROOT), passage));
        return Optional.of(byTitle.values().stream().limit(MAX_OPTIONS).toList());
    }

    /**
     * Le sujet d'une suite qui n'en a pas (« and how is it computed? ») : les mots de la question
     * précédente, et le titre du passage qui y répondait (« le ratio de Sharpe » → sa fiche).
     */
    private static Set<String> previousSubject(Question question, Index index) {
        String previous = question.history().getLast();
        DaliReading previousReading = DaliReading.of(previous, false);
        Set<String> subject = new LinkedHashSet<>(index.stemsOfQuestion(topicWords(previousReading)));
        if (!subject.isEmpty()) {
            ranked(subject, Set.of(), previousReading, question.page(), index).stream()
                    .findFirst()
                    .ifPresent(best -> subject.addAll(index.titleStems(best.passage())));
        }
        return subject;
    }

    private static Set<String> historyStems(List<String> history, Index index) {
        return history.stream()
                .flatMap(
                        previous -> index.stemsOfQuestion(DaliLexicon.toFrench(DaliReading.wordsOf(previous))).stream())
                .collect(Collectors.toSet());
    }

    private static List<Scored> ranked(
            Set<String> asked, Set<String> remembered, DaliReading reading, String page, Index index) {
        return ranked(asked, remembered, Set.of(), reading, page, index);
    }

    /** Une suite « et la version … ? » : ses mots, plus le sujet de la question précédente. */
    private static boolean isVariant(DaliReading reading) {
        return reading.isFollowUp() && reading.frenchWords().stream().anyMatch(VARIANT_WORDS::contains);
    }

    /**
     * @param subject le sujet de la question précédente, pour une suite « et la version … ? » ; vide
     *     sinon
     */
    private static List<Scored> ranked(
            Set<String> asked,
            Set<String> remembered,
            Set<String> subject,
            DaliReading reading,
            String page,
            Index index) {
        String askedKey = String.join(" ", asked.stream().sorted().toList());
        double minCoverage = asked.stream().allMatch(index::isKnown) ? MIN_COVERAGE : MIN_COVERAGE_WITH_UNKNOWN_WORD;
        List<Scored> scored = new ArrayList<>();
        for (Passage passage : index.passages()) {
            int found = 0;
            double score = 0;
            for (String stem : asked) {
                double weight = index.weightIn(passage, stem);
                score += weight;
                found += weight > 0 ? 1 : 0;
            }
            if ((double) found / asked.size() < minCoverage) {
                continue;
            }
            for (String stem : remembered) {
                if (!asked.contains(stem)) {
                    score += HISTORY_WEIGHT * index.weightIn(passage, stem);
                }
            }
            scored.add(new Scored(passage, score + bonus(passage, asked, askedKey, subject, reading, page, index)));
        }
        return scored.stream()
                .sorted(Comparator.comparingDouble(Scored::score).reversed())
                .toList();
    }

    private static double bonus(
            Passage passage,
            Set<String> asked,
            String askedKey,
            Set<String> subject,
            DaliReading reading,
            String page,
            Index index) {
        List<String> title = index.orderedTitleStems(passage);
        double bonus = 0;
        // Une question de calcul veut la formule : le titre exact d'une définition ne l'emporte pas (AUD-08)
        boolean isDefinitionOfACalculation = reading.isCalculation() && GLOSSARY.equals(passage.kind());
        boolean isExactTitle = subject.isEmpty()
                ? String.join(" ", new java.util.TreeSet<>(title)).equals(askedKey)
                : isVariantTitle(title, asked, subject);
        if (isExactTitle && !isDefinitionOfACalculation) {
            bonus += EXACT_TITLE_BONUS;
        }
        if (!title.isEmpty() && (asked.contains(title.getFirst()) || subject.contains(title.getFirst()))) {
            bonus += TITLE_START_BONUS;
        }
        // Un terme seul (« rsi », « obligasion ») se lit comme « c'est quoi … »
        boolean isBareTerm = asked.size() == 1 && !reading.isNavigation() && !reading.isCalculation();
        if ((reading.isDefinition() || isBareTerm) && GLOSSARY.equals(passage.kind())) {
            bonus += DEFINITION_GLOSSARY_BONUS;
        }
        // Une décision (ADR) explique un choix du projet, pas un mot : elle ne répond pas à « c'est quoi »
        if (reading.isDefinition() && DECISION.equals(passage.kind())) {
            bonus -= DEFINITION_DECISION_PENALTY;
        }
        if (reading.isNavigation() && (PAGE.equals(passage.kind()) || GUIDE.equals(passage.kind()))) {
            bonus += NAVIGATION_BONUS;
        }
        if (reading.isCalculation() && FORMULA.equals(passage.kind())) {
            bonus += CALCULATION_FORMULA_BONUS;
        }
        if (!page.isEmpty() && PAGE.equals(passage.kind()) && matchesPage(passage.id(), page)) {
            bonus += CURRENT_PAGE_BONUS;
        }
        return bonus;
    }

    /**
     * Le titre exact d'une variante : les mots demandés, plus au moins un mot du sujet précédent, et
     * rien d'autre (« VaR Monte Carlo » pour « et la version Monte Carlo ? » après la VaR).
     */
    private static boolean isVariantTitle(List<String> title, Set<String> asked, Set<String> subject) {
        Set<String> rest = new HashSet<>(title);
        if (!rest.containsAll(asked)) {
            return false;
        }
        rest.removeAll(asked);
        return !rest.isEmpty() && subject.containsAll(rest);
    }

    /** La racine d'un mot : sans sa terminaison la plus courante, coupée à six lettres. */
    static String stemOf(String word) {
        String stem = word;
        for (String suffix : SUFFIXES) {
            if (stem.endsWith(suffix) && stem.length() - suffix.length() >= MIN_STEM_LENGTH) {
                stem = stem.substring(0, stem.length() - suffix.length());
                break;
            }
        }
        return stem.length() > STEM_LENGTH ? stem.substring(0, STEM_LENGTH) : stem;
    }

    static boolean isMeaningful(String word) {
        return word.length() >= MIN_WORD_LENGTH && !FILLERS.contains(word);
    }

    /** Les racines des mots d'un texte qui comptent. */
    static Set<String> stemsOf(String text) {
        return DaliReading.wordsOf(text).stream()
                .filter(DaliEngine::isMeaningful)
                .map(DaliEngine::stemOf)
                .collect(Collectors.toSet());
    }

    /** Une faute de frappe tolérée entre deux mots (distance de Levenshtein). */
    static boolean isTypoOf(String typed, String known) {
        int allowed = typed.length() >= TWO_TYPOS_LENGTH ? 2 : typed.length() >= ONE_TYPO_LENGTH ? 1 : 0;
        return allowed > 0 && Math.abs(typed.length() - known.length()) <= allowed && distance(typed, known) <= allowed;
    }

    private static int distance(String first, String second) {
        int[] previous = new int[second.length() + 1];
        int[] current = new int[second.length() + 1];
        for (int column = 0; column <= second.length(); column++) {
            previous[column] = column;
        }
        for (int row = 1; row <= first.length(); row++) {
            current[0] = row;
            for (int column = 1; column <= second.length(); column++) {
                int substitution = first.charAt(row - 1) == second.charAt(column - 1) ? 0 : 1;
                current[column] = Math.min(
                        Math.min(current[column - 1] + 1, previous[column] + 1), previous[column - 1] + substitution);
            }
            int[] swap = previous;
            previous = current;
            current = swap;
        }
        return previous[second.length()];
    }

    /** Les passages lisibles, leurs racines et la rareté de chaque racine (idf). */
    private record Index(
            List<Passage> passages,
            Map<Passage, List<String>> titles,
            Map<Passage, Set<String>> texts,
            Map<String, Integer> documents,
            Map<String, Integer> wordCounts,
            Map<String, Integer> titleWordCounts) {

        static Index of(List<Passage> passages) {
            Map<Passage, List<String>> titles = new HashMap<>();
            Map<Passage, Set<String>> texts = new HashMap<>();
            Map<String, Integer> documents = new HashMap<>();
            Map<String, Integer> wordCounts = new HashMap<>();
            Map<String, Integer> titleWordCounts = new HashMap<>();
            for (Passage passage : passages) {
                List<String> titleWords = DaliReading.wordsOf(passage.title());
                List<String> textWords = DaliReading.wordsOf(passage.text());
                titles.put(
                        passage,
                        titleWords.stream()
                                .filter(DaliEngine::isMeaningful)
                                .map(DaliEngine::stemOf)
                                .distinct()
                                .toList());
                texts.put(
                        passage,
                        textWords.stream()
                                .filter(DaliEngine::isMeaningful)
                                .map(DaliEngine::stemOf)
                                .collect(Collectors.toSet()));
                Set<String> all = new HashSet<>(titles.get(passage));
                all.addAll(texts.get(passage));
                all.forEach(stem -> documents.merge(stem, 1, Integer::sum));
                titleWords.forEach(word -> wordCounts.merge(word, 1, Integer::sum));
                titleWords.forEach(word -> titleWordCounts.merge(word, 1, Integer::sum));
                textWords.forEach(word -> wordCounts.merge(word, 1, Integer::sum));
            }
            return new Index(List.copyOf(passages), titles, texts, documents, wordCounts, titleWordCounts);
        }

        Set<String> titleStems(Passage passage) {
            return new HashSet<>(titles.get(passage));
        }

        List<String> orderedTitleStems(Passage passage) {
            return titles.get(passage);
        }

        boolean isKnown(String stem) {
            return documents.containsKey(stem);
        }

        /** Le poids d'une racine dans un passage : rare, elle pèse plus ; dans le titre, trois fois plus. */
        double weightIn(Passage passage, String stem) {
            double rarity = Math.log(1.0 + (double) passages.size() / documents.getOrDefault(stem, passages.size()));
            if (titles.get(passage).contains(stem)) {
                return TITLE_WEIGHT * rarity;
            }
            return texts.get(passage).contains(stem) ? TEXT_WEIGHT * rarity : 0;
        }

        /**
         * Les racines d'une question : chaque mot inconnu de nos contenus est remplacé par le mot
         * de titre le plus fréquent à une faute de frappe près (« bolinger » → « bollinger »).
         * Seulement vers un mot de titre, ce qui nomme une chose : « Pérou » ne devient pas « perdu ».
         */
        Set<String> stemsOfQuestion(List<String> frenchWords) {
            Set<String> stems = new LinkedHashSet<>();
            for (String word : frenchWords) {
                if (!isMeaningful(word)) {
                    continue;
                }
                String known = wordCounts.containsKey(word) ? word : corrected(word);
                stems.add(stemOf(known));
            }
            return stems;
        }

        private String corrected(String typed) {
            return titleWordCounts.entrySet().stream()
                    .filter(entry -> isMeaningful(entry.getKey()) && isTypoOf(typed, entry.getKey()))
                    .max(Map.Entry.comparingByValue())
                    .map(Map.Entry::getKey)
                    .orElse(typed);
        }
    }
}
