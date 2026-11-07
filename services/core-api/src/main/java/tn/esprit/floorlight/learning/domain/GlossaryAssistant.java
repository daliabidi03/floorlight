package tn.esprit.floorlight.learning.domain;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Le moteur de l'assistant livré (EXT-09, F-EXT-12) : il rapproche la question des termes du
 * glossaire, sans rien inventer. Si rien ne correspond assez, il le dit. Aucun service externe.
 */
public final class GlossaryAssistant implements VocabularyAssistant {

    /** La question et le terme doivent se recouvrir au moins à cette hauteur. */
    static final double MIN_COVERAGE = 0.6;

    private static final int MAX_RELATED = 3;
    private static final double EXACT_BONUS = 1.0;

    /** Mots qui ne disent rien du terme cherché. */
    private static final Set<String> FILLERS = Set.of(
            "c",
            "est",
            "quoi",
            "qu",
            "que",
            "ce",
            "qui",
            "un",
            "une",
            "le",
            "la",
            "les",
            "l",
            "d",
            "de",
            "du",
            "des",
            "a",
            "au",
            "aux",
            "en",
            "et",
            "ou",
            "signifie",
            "veut",
            "dire",
            "definition",
            "mot",
            "terme",
            "explique",
            "expliquez",
            "moi",
            "peux",
            "pouvez",
            "tu",
            "vous",
            "comment",
            "pourquoi",
            "sur",
            "the");

    @Override
    public Optional<AssistantMatch> answer(String question, List<AssistantEntry> entries) {
        Set<String> asked = meaningfulWords(question);
        if (asked.isEmpty()) {
            return Optional.empty();
        }
        String normalizedQuestion = String.join(" ", wordsOf(question));
        List<Scored> ranked = entries.stream()
                .map(entry -> scoredOf(entry, asked, normalizedQuestion))
                .filter(scored -> scored.found() > 0)
                .sorted(Comparator.comparingDouble(Scored::score)
                        .thenComparingLong(Scored::found)
                        .reversed())
                .toList();
        if (ranked.isEmpty() || ranked.getFirst().score() < MIN_COVERAGE) {
            return Optional.empty();
        }
        List<AssistantEntry> related =
                ranked.stream().skip(1).limit(MAX_RELATED).map(Scored::entry).toList();
        return Optional.of(new AssistantMatch(ranked.getFirst().entry(), related));
    }

    /**
     * @param found mots du terme présents dans la question
     * @param score la meilleure couverture, du terme par la question ou l'inverse, plus un bonus si
     *     le terme est écrit tel quel
     */
    private record Scored(AssistantEntry entry, long found, double score) {}

    private static Scored scoredOf(AssistantEntry entry, Set<String> asked, String normalizedQuestion) {
        Set<String> termWords = meaningfulWords(entry.term());
        long found = termWords.stream().filter(asked::contains).count();
        if (termWords.isEmpty() || found == 0) {
            return new Scored(entry, 0, 0);
        }
        double coverage = Math.max((double) found / termWords.size(), (double) found / asked.size());
        String phrase = String.join(" ", wordsOf(entry.term()));
        return new Scored(entry, found, normalizedQuestion.contains(phrase) ? coverage + EXACT_BONUS : coverage);
    }

    private static Set<String> meaningfulWords(String text) {
        return Arrays.stream(wordsOf(text))
                .filter(word -> !FILLERS.contains(word))
                .map(GlossaryAssistant::singular)
                .collect(Collectors.toSet());
    }

    /** « Les stop-loss » trouve « stop-loss », « obligations » trouve « obligation ». */
    private static String singular(String word) {
        return word.length() > 3 && word.endsWith("s") ? word.substring(0, word.length() - 1) : word;
    }

    private static String[] wordsOf(String text) {
        String plain = Normalizer.normalize(text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT);
        return Arrays.stream(plain.split("[^a-z0-9]+"))
                .filter(word -> !word.isEmpty())
                .toArray(String[]::new);
    }
}
