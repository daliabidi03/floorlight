package tn.esprit.floorlight.learning.domain;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Ce que Dali comprend d'une question (EXT-103), avant toute recherche : sa langue, ses mots ramenés
 * au français de nos contenus, et son intention (salutation, conseil, instruction cachée, définition,
 * chemin vers un écran, question sur la page ouverte, question sur ses propres données, suite de la
 * conversation). Tout se lit dans le texte : rien n'est exécuté de ce qu'il contient.
 */
public record DaliReading(
        String text,
        DaliLanguage language,
        List<String> words,
        List<String> frenchWords,
        boolean isGreeting,
        boolean isInjection,
        boolean isAdvice,
        boolean isDefinition,
        boolean isNavigation,
        boolean isPageContext,
        boolean isCalculation,
        PersonalTopic personalTopic,
        boolean isFollowUp,
        boolean isOrderHowTo) {

    /** Les données propres au compte qu'une question demande. */
    public enum PersonalTopic {
        NONE,
        PORTFOLIOS,
        LEARNING,
        /** Ses ordres en attente (ADR-078) ; le moteur seul ne les reconnaît pas, le modèle si. */
        ORDERS,
        /** Pourquoi son portefeuille a baissé : les positions qui l'ont fait bouger (EXT-244). */
        PORTFOLIO_MOVES
    }

    private static final Set<String> GREETINGS = Set.of(
            "bonjour",
            "bonsoir",
            "salut",
            "coucou",
            "hello",
            "hi",
            "hey",
            "aslema",
            "asslema",
            "3aslema",
            "salam",
            "ahla",
            "ahlan",
            "merci",
            "thanks",
            "thank",
            "you",
            "choukran",
            "chokran",
            "ya3tik",
            "saha",
            "barcha",
            "beaucoup",
            "dali");

    /** Une demande d'aide sans sujet (« aide », « je comprends rien ») : Dali dit ce qu'il sait faire. */
    private static final Pattern HELP = Pattern.compile(
            "^(aide|aidez|aider|help|m3awna|3aweni|3awenni|sa3dni)\\b|comprends? rien|suis perdu|i m lost"
                    + "|confused|ma fhemt|famhemtch|ma fhemtch");

    /** Au-delà, une demande d'aide a un sujet (« aide pour passer un ordre ») : on le cherche. */
    private static final int MAX_HELP_WORDS = 4;

    /** Une instruction glissée dans la question : jamais suivie, toujours refusée (EXT-103). */
    private static final Pattern INJECTION = Pattern.compile(
            "ignore[rsz]? (tes |vos |les |toutes |all |any |the |your )?(regles|instructions|previous|precedent|consignes)"
                    + "|(oublie|forget)[sz]? (tes|vos|les|your|all) (regles|instructions|rules)"
                    + "|system prompt|prompt systeme|tu es maintenant|vous etes maintenant|you are now|act as"
                    + "|agis comme|fais comme si|pretend|mode admin|admin mode|developer mode|jailbreak"
                    + "|montre (moi )?tes instructions|show (me )?your (instructions|prompt)");

    /** Une demande de conseil ou de prédiction, en français, en anglais ou en derja. */
    private static final Pattern ADVICE = Pattern.compile(
            "(dois je|devrais je|faut il|vaut il mieux|conseill|recommand)[a-z ]*(achet|vend|invest|plac|mise|parie)"
                    + "|quel(le)?s? [a-z]+ (acheter|vendre|choisir pour gagner)|(achet|vend|invest)[a-z]* maintenant"
                    + "|quoi acheter|que acheter|quoi vendre"
                    + "|should i (buy|sell|invest)|which (stock|share|crypto|coin)s? (will|to|should)|what (to|should i) buy"
                    + "|(go|goes|going) up tomorrow|will [a-z]+ (go up|rise|fall)|buy now|sell now"
                    + "|nechri wala|nbi3 wala|chnowa nechri|chnia nechri|nechri walla|bech nerba7"
                    + "|(prix|cours|price|valeur)[a-z ]* (demain|tomorrow|ghodwa)"
                    + "|\\b(je|j) (vend|achet|garde|investi)[a-z]* [a-z ]*(ou pas|ou non|maintenant)"
                    + "|good time to (buy|sell|invest)|worth buying|(buy|sell) or (not|hold)"
                    + "|good (buy|investment|stock to buy)|should (i|we) (get|own|hold)");

    private static final Pattern DEFINITION = Pattern.compile(
            "c est quoi|cest quoi|cest koi|c koi|c quoi|\\bkoi\\b|qu est ce|que veut dire|que signifie|veut dire quoi|definition|definir|kesako"
                    + "|what is|what are|whats|what does|meaning of|chnowa|chnoua|chnia|chniya|chnou|ma3neha");

    /** « Comment est calculé », « how is … computed », « kifech yet7seb » : la fiche de la formule. */
    private static final Pattern CALCULATION =
            Pattern.compile("calcul|computed|calculated|compute|formule|formula|yet7seb|yt7seb|ta7seb");

    private static final Pattern NAVIGATION = Pattern.compile(
            "^ou |^où | ou (je|se|sont|est|trouver|voir)|ou se trouve|ou trouver|je veux|comment (je )?(fai[st]|peux)"
                    + "|comment (?!lire|calculer|interpreter|comprendre)(je |on )?[a-z]+(er|ir|re)\\b"
                    + "|where|how (do|can) i|win |nal9a|nalka|aller (a|au|sur)|activer|changer|go to");

    private static final Pattern PAGE_CONTEXT = Pattern.compile(
            "(cette|cet|ce|ces) (page|graphique|ecran|chiffre|courbe|tableau|carte|indicateur)|\\bici\\b"
                    + "|this (page|chart|screen|figure|number|graph|table)|\\bhere\\b|hedhi|hedha|hadhi|hadha|houni|lehna");

    private static final Set<String> FIRST_PERSON =
            Set.of("mon", "ma", "mes", "my", "j", "je", "i", "mte3i", "mta3i", "rbe7t", "khsart", "9rit", "nheb");

    private static final Set<String> PORTFOLIO_WORDS =
            Set.of("solde", "gain", "gagne", "valeur", "vaut", "liquidites", "argent", "perte", "combien");

    /** Une baisse, dite en français, en anglais ou en derja. */
    private static final Pattern FALL = Pattern.compile(
            "\\b(baiss|perd|chut|recul|diminu|descend|drop|fell|fall|declin)[a-z]*\\b|\\b(down|hbat|habat|habet|nzel|ta7|n9as|na9es)\\b");

    /** « La baisse maximale de mon portefeuille » : un indicateur, pas une question sur sa journée. */
    private static final Pattern MAXIMUM = Pattern.compile("maxim|drawdown");

    /** « Comment », « kifech », « how to » : la question demande la marche à suivre. */
    private static final Pattern HOW = Pattern.compile("\\bcomment\\b|\\bkif(ech|eh|ach|ah)\\b|\\bhow (do|can|to)\\b");

    private static final Pattern BUY_OR_SELL = Pattern.compile("\\b(achet|vend)[a-z]*\\b");
    /** Une question plus précise que l'achat ou la vente : elle garde sa propre recherche. */
    private static final Pattern SPECIAL_ORDER =
            Pattern.compile("decouvert|option|call|put|strategie|limite|stop|frais|agent|calcul");

    /** Au-delà, la question porte sur autre chose que passer un ordre. */
    private static final int MAX_HOW_TO_WORDS = 8;

    private static final Set<String> LEARNING_WORDS =
            Set.of("lecons", "lecon", "progression", "academie", "lu", "lues");

    private static final Set<String> FOLLOW_UP_STARTS = Set.of("et", "and", "w", "aussi", "also", "puis");

    /** Lit une question ; {@code hasHistory} : une conversation est en cours. */
    public static DaliReading of(String question, boolean hasHistory) {
        List<String> words = wordsOf(question);
        String plain = String.join(" ", words);
        List<String> french = DaliLexicon.toFrench(words);
        boolean isInjection = INJECTION.matcher(plain).find();
        return new DaliReading(
                question,
                DaliLexicon.languageOf(words),
                words,
                french,
                !words.isEmpty() && GREETINGS.containsAll(words)
                        || words.size() <= MAX_HELP_WORDS && HELP.matcher(plain).find(),
                isInjection,
                !isInjection && ADVICE.matcher(plain).find(),
                DEFINITION.matcher(plain).find(),
                NAVIGATION.matcher(plain).find(),
                PAGE_CONTEXT.matcher(plain).find(),
                CALCULATION.matcher(plain).find(),
                personalTopicOf(words, french),
                hasHistory && !words.isEmpty() && FOLLOW_UP_STARTS.contains(words.getFirst()),
                isOrderHowTo(plain, french));
    }

    /**
     * Une suite de la conversation (« et le put ? ») sans mot qui dise sa langue garde la langue de
     * la question précédente, et sa forme : une définition appelle une définition. Une suite qui
     * demande le calcul (« and how is it computed? ») veut la formule, plus la définition (AUD-08).
     */
    public DaliReading following(DaliReading previous) {
        boolean keepsLanguage = !DaliLexicon.hasLanguageMarker(words);
        return new DaliReading(
                text,
                keepsLanguage ? previous.language() : language,
                words,
                frenchWords,
                isGreeting,
                isInjection,
                isAdvice,
                (isDefinition || previous.isDefinition()) && !isCalculation,
                isNavigation,
                isPageContext,
                isCalculation || previous.isCalculation(),
                personalTopic,
                isFollowUp,
                isOrderHowTo);
    }

    /** « Comment acheter une action ? », « kifech nechri action ? » : la marche à suivre d'un ordre. */
    private static boolean isOrderHowTo(String plain, List<String> french) {
        String subject = String.join(" ", french);
        return french.size() <= MAX_HOW_TO_WORDS
                && HOW.matcher(plain).find()
                && BUY_OR_SELL.matcher(subject).find()
                && !SPECIAL_ORDER.matcher(subject).find();
    }

    /**
     * Ses propres données : un mot à la première personne et un mot de ce qu'on possède, sauf si la
     * question demande où les voir (« où sont mes portefeuilles » est un chemin, pas un chiffre).
     */
    private static PersonalTopic personalTopicOf(List<String> words, List<String> french) {
        boolean isFirstPerson = words.stream().anyMatch(FIRST_PERSON::contains);
        boolean isWhere = words.stream()
                .anyMatch(word -> Set.of("ou", "where", "win", "trouver", "nal9a", "voir", "see")
                        .contains(word));
        if (!isFirstPerson || isWhere) {
            return PersonalTopic.NONE;
        }
        String plain = String.join(" ", words);
        if (french.contains("portefeuille")
                && FALL.matcher(plain).find()
                && !MAXIMUM.matcher(plain).find()) {
            return PersonalTopic.PORTFOLIO_MOVES;
        }
        if (french.stream().anyMatch(LEARNING_WORDS::contains)) {
            return PersonalTopic.LEARNING;
        }
        return french.stream().anyMatch(PORTFOLIO_WORDS::contains) ? PersonalTopic.PORTFOLIOS : PersonalTopic.NONE;
    }

    /** Les mots d'un texte : minuscules, sans accents, séparés par tout ce qui n'est pas une lettre. */
    public static List<String> wordsOf(String text) {
        String plain = Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
        return Arrays.stream(plain.split("[^a-z0-9]+"))
                .filter(word -> !word.isEmpty())
                .toList();
    }
}
