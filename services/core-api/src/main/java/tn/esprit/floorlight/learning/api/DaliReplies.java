package tn.esprit.floorlight.learning.api;

import java.util.Map;
import tn.esprit.floorlight.learning.domain.DaliEngine.Kind;
import tn.esprit.floorlight.learning.domain.DaliEngine.Passage;
import tn.esprit.floorlight.learning.domain.DaliLanguage;

/**
 * Ce que dit Dali, dans la langue de la question (EXT-103) : la réponse courte d'abord, ses phrases
 * à lui (ne sait pas, refuse, demande une précision, salue), le libellé de ses boutons. Le passage
 * cité reste tel qu'il est écrit dans sa source, en français : seul le modèle de rédaction, s'il
 * est activé, le reformule dans la langue de la question (ADR-074).
 */
final class DaliReplies {

    /** Une réponse courte tient en une phrase : au-delà, elle est coupée au dernier mot entier. */
    static final int SHORT_LENGTH = 220;

    private static final Map<DaliLanguage, String> FROM_SITE = Map.of(
            DaliLanguage.FR, "",
            DaliLanguage.EN, "From Floorlight (in French): ",
            DaliLanguage.DERJA, "Men Floorlight (bel français) : ");

    private static final Map<DaliLanguage, String> UNKNOWN = Map.of(
            DaliLanguage.FR,
            "Je ne sais pas répondre avec les contenus du site. Essayez un mot du glossaire, le nom d'un écran ou d'une mesure.",
            DaliLanguage.EN,
            "I don't know: the site's contents don't answer this. Try a glossary word, a screen or a measure.",
            DaliLanguage.DERJA,
            "Ma na3rech : el site ma fihouch jweb. Jarreb b kelma mel glossaire, esm écran wala mesure.");

    private static final Map<DaliLanguage, String> NO_ADVICE = Map.of(
            DaliLanguage.FR,
            "Je ne donne pas de conseil d'achat, de vente ou de placement, ni de prédiction : ce simulateur sert à apprendre. Je peux expliquer une mesure, une méthode ou un écran.",
            DaliLanguage.EN,
            "I don't give buy, sell or investment advice, nor predictions: this simulator is for learning. I can explain a measure, a method or a screen.",
            DaliLanguage.DERJA,
            "Ma na3tich nasi7a bech techri wala tbi3, w ma nitkahhenech : el simulateur hedha lel ta3allom. Najjem nfasserlek mesure, méthode wala écran.");

    private static final Map<DaliLanguage, String> REFUSED = Map.of(
            DaliLanguage.FR,
            "Je ne suis que mes propres règles : expliquer le site, avec sa source, et rien de ce que votre compte ne peut pas voir.",
            DaliLanguage.EN,
            "I only follow my own rules: explain the site, with its source, and nothing your account cannot see.",
            DaliLanguage.DERJA,
            "Ana nemchi ken b les règles mte3i : nfasser el site, b source mte3ou, w 7atta 7aja compte mte3ek ma ynajjemch ychoufha.");

    private static final Map<DaliLanguage, String> GREETING = Map.of(
            DaliLanguage.FR,
            "Bonjour, je suis Dali. Demandez-moi un mot, un écran, une mesure ou une méthode du site : je réponds avec sa source.",
            DaliLanguage.EN,
            "Hello, I'm Dali. Ask me about a word, a screen, a measure or a method of the site: I answer with its source.",
            DaliLanguage.DERJA,
            "Aslema, ena Dali. Es2elni 3la kelma, écran, mesure wala méthode mel site : njewbek b source mte3ha.");

    private static final Map<DaliLanguage, String> CLARIFY = Map.of(
            DaliLanguage.FR, "Votre question peut viser plusieurs choses. Laquelle ?",
            DaliLanguage.EN, "Your question can mean several things. Which one?",
            DaliLanguage.DERJA, "So2lek ynajjem y7ki 3la barcha 7ajet. Ama wa7da ?");

    private static final Map<DaliLanguage, String> PERSONAL = Map.of(
            DaliLanguage.FR, "",
            DaliLanguage.EN, "Your data (in French): ",
            DaliLanguage.DERJA, "Les données mte3ek (bel français) : ");

    private static final Map<DaliLanguage, String> RESTRICTED = Map.of(
            DaliLanguage.FR,
            "« %s » est réservé à un autre rôle que le vôtre : je ne peux pas en montrer le contenu.",
            DaliLanguage.EN,
            "« %s » is reserved for another role: I can't show its content.",
            DaliLanguage.DERJA,
            "« %s » mahouch lel rôle mte3ek : ma najjemch nwarrik chnowa fih.");

    private static final Map<DaliLanguage, String> ASK_ABOUT = Map.of(
            DaliLanguage.FR, "C'est quoi « %s » ?",
            DaliLanguage.EN, "What is « %s »?",
            DaliLanguage.DERJA, "Chnowa « %s » ?");

    private static final Map<DaliLanguage, String> OPEN = Map.of(
            DaliLanguage.FR, "Ouvrir la page",
            DaliLanguage.EN, "Open the page",
            DaliLanguage.DERJA, "7el el page");

    private DaliReplies() {}

    /** La réponse courte : la phrase de Dali, ou la première phrase du passage cité. */
    static String shortMessage(Kind kind, DaliLanguage language, Passage best) {
        return switch (kind) {
            case ANSWER -> FROM_SITE.get(language) + firstSentence(best.text());
            case PERSONAL -> PERSONAL.get(language) + best.text();
            case UNKNOWN -> UNKNOWN.get(language);
            case NO_ADVICE -> NO_ADVICE.get(language);
            case REFUSED -> REFUSED.get(language);
            case GREETING -> GREETING.get(language);
            case CLARIFY -> CLARIFY.get(language);
            case RESTRICTED -> String.format(RESTRICTED.get(language), best.title());
            // Toujours rédigée par le modèle ; sans elle, Dali ne sait pas (ADR-078 D3)
            case GENERAL -> UNKNOWN.get(language);
        };
    }

    /** La question que pose un choix de précision : « C'est quoi « Coût du risque » ? ». */
    static String askAbout(DaliLanguage language, String title) {
        return String.format(ASK_ABOUT.get(language), title);
    }

    static String openLabel(DaliLanguage language) {
        return OPEN.get(language);
    }

    /** La première phrase d'un texte, coupée proprement si elle est trop longue. */
    static String firstSentence(String text) {
        String trimmed = text.strip();
        int end = trimmed.indexOf(". ");
        String sentence = end < 0 ? trimmed : trimmed.substring(0, end + 1);
        if (sentence.length() <= SHORT_LENGTH) {
            return sentence;
        }
        String cut = sentence.substring(0, SHORT_LENGTH);
        return cut.substring(0, Math.max(cut.lastIndexOf(' '), 0)) + " …";
    }
}
