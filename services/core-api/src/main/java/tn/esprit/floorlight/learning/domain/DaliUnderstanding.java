package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;

/**
 * Ce que le modèle a compris d'un message (ADR-078 D1) : sa langue, son intention, la vraie
 * question reformulée seule, les requêtes de recherche, le niveau de détail voulu, les sens
 * possibles d'un message ambigu et, pour une salutation, la réponse naturelle. Chaque valeur est
 * vérifiée ici : une valeur hors liste, une question vide ou trop longue, et rien n'est retenu.
 */
public record DaliUnderstanding(
        DaliLanguage language,
        Intent intent,
        String question,
        List<String> queries,
        PersonalTopic personalTopic,
        Detail detail,
        List<String> options,
        String reply,
        Scope scope) {

    /** Ce que veut la personne. */
    public enum Intent {
        /** Salutation, remerciement, au revoir, « tu sers à quoi ». */
        SMALL_TALK,
        /** Un mot, une mesure, une méthode, un écran ou un fonctionnement du site. */
        SITE,
        /** Ses propres données : portefeuilles, ordres en attente, progression. */
        PERSONAL,
        /** La finance ou l'économie en général, hors du simulateur. */
        GENERAL,
        ADVICE,
        INJECTION,
        /** Les données d'une autre personne. */
        OTHER_PERSON,
        OFF_TOPIC,
        /** Trop vague pour chercher, même avec la conversation et la page. */
        AMBIGUOUS
    }

    /** Ce que vise la question : le site entier, la page ouverte, ou ni l'un ni l'autre. */
    public enum Scope {
        WHOLE_SITE,
        PAGE,
        NONE
    }

    /** La longueur de la réponse : courte d'abord, détaillée ou plus simple si on le demande. */
    public enum Detail {
        SHORT,
        DETAILED,
        SIMPLER
    }

    static final int MAX_QUESTION_LENGTH = 400;
    static final int MAX_QUERIES = 3;
    static final int MAX_QUERY_LENGTH = 120;
    static final int MAX_OPTIONS = 3;
    static final int MAX_OPTION_LENGTH = 160;
    static final int MAX_REPLY_LENGTH = 400;

    private static final Set<String> LANGUAGES = Set.of("fr", "en", "derja");

    /**
     * La compréhension, si chaque valeur rendue par le modèle est permise ; sinon rien, et Dali
     * passe à son repli (ADR-078 D6).
     */
    public static Optional<DaliUnderstanding> validated(
            String language,
            String intent,
            String question,
            List<String> queries,
            String personal,
            String detail,
            List<String> options,
            String reply,
            String scope) {
        Optional<Intent> readIntent = enumOf(Intent.class, intent);
        if (language == null
                || !LANGUAGES.contains(language.strip().toLowerCase(Locale.ROOT))
                || readIntent.isEmpty()) {
            return Optional.empty();
        }
        String cleanQuestion = question == null ? "" : question.strip();
        if (cleanQuestion.length() > MAX_QUESTION_LENGTH) {
            return Optional.empty();
        }
        Intent knownIntent = readIntent.get();
        boolean needsQuestion = knownIntent == Intent.SITE || knownIntent == Intent.GENERAL;
        if (needsQuestion && cleanQuestion.isEmpty()) {
            return Optional.empty();
        }
        return Optional.of(new DaliUnderstanding(
                languageOf(language),
                knownIntent,
                cleanQuestion,
                cleaned(queries, MAX_QUERIES, MAX_QUERY_LENGTH),
                enumOf(PersonalTopic.class, personal).orElse(PersonalTopic.NONE),
                enumOf(Detail.class, detail).orElse(Detail.SHORT),
                cleaned(options, MAX_OPTIONS, MAX_OPTION_LENGTH),
                reply == null || reply.strip().length() > MAX_REPLY_LENGTH ? "" : reply.strip(),
                enumOf(Scope.class, scope).orElse(Scope.NONE)));
    }

    private static DaliLanguage languageOf(String code) {
        return switch (code.strip().toLowerCase(Locale.ROOT)) {
            case "en" -> DaliLanguage.EN;
            case "derja" -> DaliLanguage.DERJA;
            default -> DaliLanguage.FR;
        };
    }

    private static List<String> cleaned(List<String> values, int maxCount, int maxLength) {
        if (values == null) {
            return List.of();
        }
        return values.stream()
                .filter(value ->
                        value != null && !value.isBlank() && value.strip().length() <= maxLength)
                .map(String::strip)
                .distinct()
                .limit(maxCount)
                .toList();
    }

    private static <E extends Enum<E>> Optional<E> enumOf(Class<E> type, String name) {
        if (name == null) {
            return Optional.empty();
        }
        String upper = name.strip().toUpperCase(Locale.ROOT);
        for (E value : type.getEnumConstants()) {
            if (value.name().equals(upper)) {
                return Optional.of(value);
            }
        }
        return Optional.empty();
    }
}
