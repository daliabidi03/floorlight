package tn.esprit.floorlight.learning.domain;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Le moteur de Dali, l'assistant du site (EXT-84, ADR-062) : il cherche la question dans nos propres
 * contenus et rend le passage qui y répond le mieux, avec sa source. Sans modèle de langue, sans
 * service externe : rien n'est inventé, et il dit quand il ne sait pas. Il ne donne jamais de
 * conseil en investissement, et ne lit que ce que le compte a le droit de voir.
 */
public final class DaliEngine {

    /** Ce que rend Dali : une réponse, « je ne sais pas », ou le refus de conseiller. */
    public enum Kind {
        ANSWER,
        UNKNOWN,
        NO_ADVICE
    }

    /** Un passage cherchable : sa sorte, son titre, son texte, son lien et qui peut le lire. */
    public record Passage(
            String id, String kind, String title, String text, String link, String source, String audience) {}

    public record Answer(Kind kind, Passage best, List<Passage> related) {}

    /** Un passage lisible par tous les comptes. */
    public static final String EVERYONE = "ALL";

    /** La part des mots de la question qu'un passage doit contenir pour y répondre. */
    static final double MIN_COVERAGE = 0.5;

    /**
     * Un mot qu'aucun contenu ne connaît (« Pérou ») signale une question hors du site : il faut
     * alors retrouver les trois quarts des mots, pas la moitié.
     */
    static final double MIN_COVERAGE_WITH_UNKNOWN_WORD = 0.75;

    static final int MAX_RELATED = 3;
    private static final double TITLE_WEIGHT = 3.0;
    private static final double TEXT_WEIGHT = 1.0;
    /** Le titre redit la question : le terme du glossaire, l'écran cherché. */
    private static final double EXACT_TITLE_BONUS = 5.0;
    /** Les mots se comparent par leur début : « chandeliers » trouve « chandelier ». */
    private static final int STEM_LENGTH = 6;

    private static final int MIN_WORD_LENGTH = 3;

    /** Une question de définition : le glossaire y répond d'abord, avant les fiches techniques. */
    private static final Pattern DEFINITION =
            Pattern.compile("(c est quoi|qu est ce|que veut dire|que signifie|definition|definir)");

    private static final double DEFINITION_GLOSSARY_BONUS = 3.0;
    private static final String GLOSSARY = "GLOSSARY";

    /** Une demande de conseil d'achat, de vente ou de placement. */
    private static final Pattern ADVICE =
            Pattern.compile("(dois je|devrais je|faut il|vaut il mieux|conseill|recommand|que me conseill)[a-z ]*"
                    + "(achet|vend|invest|plac|mise|parie)"
                    + "|quel(le)?s? [a-z]+ (acheter|vendre|choisir pour gagner)"
                    + "|(achet|vend|invest)[a-z]* maintenant");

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
            "est-ce",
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
            "se");

    private DaliEngine() {}

    /**
     * La réponse à une question, parmi les passages que les permissions du compte ouvrent. Les
     * mots rares pèsent plus que les mots fréquents (idf), un mot du titre plus qu'un mot du texte.
     */
    public static Answer answer(String question, List<Passage> passages, Set<String> permissions) {
        String plain = String.join(" ", wordsOf(question));
        if (ADVICE.matcher(plain).find()) {
            return new Answer(Kind.NO_ADVICE, null, List.of());
        }
        Set<String> asked = stemsOf(question);
        List<Passage> readable = passages.stream()
                .filter(passage -> EVERYONE.equals(passage.audience()) || permissions.contains(passage.audience()))
                .toList();
        if (asked.isEmpty() || readable.isEmpty()) {
            return new Answer(Kind.UNKNOWN, null, List.of());
        }
        Map<Passage, Set<String>> titles = new HashMap<>();
        Map<Passage, Set<String>> texts = new HashMap<>();
        Map<String, Integer> documents = new HashMap<>();
        for (Passage passage : readable) {
            titles.put(passage, stemsOf(passage.title()));
            texts.put(passage, stemsOf(passage.text()));
            Set<String> all = new HashSet<>(titles.get(passage));
            all.addAll(texts.get(passage));
            all.forEach(stem -> documents.merge(stem, 1, Integer::sum));
        }
        String askedKey = String.join(" ", asked.stream().sorted().toList());
        boolean isDefinition = DEFINITION.matcher(plain).find();
        double minCoverage =
                asked.stream().allMatch(documents::containsKey) ? MIN_COVERAGE : MIN_COVERAGE_WITH_UNKNOWN_WORD;
        List<Scored> ranked = readable.stream()
                .map(passage -> scored(passage, asked, askedKey, titles, texts, documents, readable.size()))
                .map(scored -> isDefinition && GLOSSARY.equals(scored.passage().kind())
                        ? new Scored(scored.passage(), scored.score() + DEFINITION_GLOSSARY_BONUS, scored.coverage())
                        : scored)
                .filter(scored -> scored.coverage() >= minCoverage)
                .sorted(Comparator.comparingDouble(Scored::score).reversed())
                .toList();
        if (ranked.isEmpty()) {
            return new Answer(Kind.UNKNOWN, null, List.of());
        }
        List<Passage> related =
                ranked.stream().skip(1).limit(MAX_RELATED).map(Scored::passage).toList();
        return new Answer(Kind.ANSWER, ranked.getFirst().passage(), related);
    }

    private record Scored(Passage passage, double score, double coverage) {}

    private static Scored scored(
            Passage passage,
            Set<String> asked,
            String askedKey,
            Map<Passage, Set<String>> titles,
            Map<Passage, Set<String>> texts,
            Map<String, Integer> documents,
            int total) {
        double score = 0;
        int found = 0;
        for (String stem : asked) {
            double rarity = Math.log(1.0 + (double) total / documents.getOrDefault(stem, total));
            if (titles.get(passage).contains(stem)) {
                score += TITLE_WEIGHT * rarity;
                found++;
            } else if (texts.get(passage).contains(stem)) {
                score += TEXT_WEIGHT * rarity;
                found++;
            }
        }
        if (String.join(" ", titles.get(passage).stream().sorted().toList()).equals(askedKey)) {
            score += EXACT_TITLE_BONUS;
        }
        return new Scored(passage, score, (double) found / asked.size());
    }

    /** Les racines des mots qui comptent : sans accents, sans mots vides, coupées à six lettres. */
    static Set<String> stemsOf(String text) {
        return Arrays.stream(wordsOf(text))
                .filter(word -> word.length() >= MIN_WORD_LENGTH && !FILLERS.contains(word))
                .map(word -> word.length() > STEM_LENGTH ? word.substring(0, STEM_LENGTH) : word)
                .collect(Collectors.toSet());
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
