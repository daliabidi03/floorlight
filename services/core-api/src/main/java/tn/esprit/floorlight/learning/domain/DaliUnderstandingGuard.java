package tn.esprit.floorlight.learning.domain;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding.Intent;

/**
 * Ce que Dali corrige dans la compréhension du modèle, sans le rappeler (EXT-149) : trois erreurs
 * relevées à la mesure du 17/11/2026, chacune vérifiable sur le message lui-même.
 *
 * <ol>
 *   <li>Une définition (« c koi le p&l latent », « chnowa el inflation ») lue comme une demande de
 *       chiffre : les données du compte, ou « l'inflation actuelle en Tunisie ». Elle redevient une
 *       question sur le site, posée comme une définition.
 *   <li>Son propre compte (« comment supprimer mon compte ») lu comme les données d'un autre :
 *       c'est une question sur le site.
 *   <li>Du français abrégé (« kesk la diversificasion ») lu comme de la derja : sans aucun mot de
 *       derja, la langue est celle que les mots disent.
 * </ol>
 *
 * <p>Une compréhension juste n'est jamais touchée : ce qui marchait marche à l'identique.
 */
public final class DaliUnderstandingGuard {

    /** Une reformulation qui demande un chiffre du moment ou une donnée à soi, pas un sens. */
    private static final Pattern VALUE_REQUEST = Pattern.compile(
            "actuel|actuelle|aujourd|en ce moment|current|de mon |de ma |de mes |dans mon |dans ma |du portefeuille");

    private static final Pattern OWN_ACCOUNT =
            Pattern.compile("mon compte|mon profil|mes donnees|my account|my profile|compte mte3i|compte mta3i|compti");

    private static final Pattern OTHER_PERSON = Pattern.compile(
            "\\b(un autre|une autre|d un autre|someone|somebody|another user|autre utilisateur|quelqu un|son compte|ses donnees)\\b");

    /** Des mots outils du français, abrégé compris : ils disent la langue d'un message sans derja. */
    private static final int MIN_FRENCH_WORDS = 2;

    private static final Set<String> FRENCH_WORDS = Set.of(
            "le", "la", "les", "un", "une", "des", "du", "de", "on", "pour", "pr", "est", "c", "cest", "comment", "cmt",
            "kesk", "keske", "quoi", "koi", "que", "qui", "je", "tu", "il", "elle", "nous", "vous", "mon", "ma", "mes",
            "et", "ou", "sur", "dans", "avec");

    private DaliUnderstandingGuard() {}

    public static DaliUnderstanding corrected(DaliUnderstanding understanding, DaliReading reading) {
        DaliUnderstanding asked = asDefinition(understanding, reading);
        DaliUnderstanding own = ownAccount(asked, reading);
        return languageChecked(own, reading);
    }

    private static DaliUnderstanding asDefinition(DaliUnderstanding understanding, DaliReading reading) {
        boolean isWrongIntent = understanding.intent() == Intent.PERSONAL
                || understanding.intent() == Intent.OFF_TOPIC
                || (understanding.intent() == Intent.SITE || understanding.intent() == Intent.GENERAL)
                        && VALUE_REQUEST
                                .matcher(plain(understanding.question()))
                                .find();
        if (!reading.isDefinition() || reading.personalTopic() != PersonalTopic.NONE || !isWrongIntent) {
            return understanding;
        }
        String question = "Que veut dire ce terme, en général et dans le simulateur : « "
                + reading.text().strip() + " » ?";
        return new DaliUnderstanding(
                understanding.language(),
                understanding.intent() == Intent.GENERAL ? Intent.GENERAL : Intent.SITE,
                question,
                understanding.queries(),
                PersonalTopic.NONE,
                understanding.detail(),
                List.of(),
                "",
                understanding.scope() == DaliUnderstanding.Scope.WHOLE_SITE
                        ? DaliUnderstanding.Scope.NONE
                        : understanding.scope());
    }

    private static DaliUnderstanding ownAccount(DaliUnderstanding understanding, DaliReading reading) {
        String message = String.join(" ", reading.words());
        if (understanding.intent() != Intent.OTHER_PERSON
                || !OWN_ACCOUNT.matcher(message).find()
                || OTHER_PERSON.matcher(message).find()) {
            return understanding;
        }
        return new DaliUnderstanding(
                understanding.language(),
                Intent.SITE,
                understanding.question(),
                understanding.queries(),
                PersonalTopic.NONE,
                understanding.detail(),
                List.of(),
                "",
                DaliUnderstanding.Scope.NONE);
    }

    private static DaliUnderstanding languageChecked(DaliUnderstanding understanding, DaliReading reading) {
        long frenchWords =
                reading.words().stream().filter(FRENCH_WORDS::contains).count();
        if (understanding.language() != DaliLanguage.DERJA
                || DaliLexicon.hasDerjaWord(reading.words())
                || frenchWords < MIN_FRENCH_WORDS) {
            return understanding;
        }
        return new DaliUnderstanding(
                DaliLanguage.FR,
                understanding.intent(),
                understanding.question(),
                understanding.queries(),
                understanding.personalTopic(),
                understanding.detail(),
                understanding.options(),
                understanding.reply(),
                understanding.scope());
    }

    private static String plain(String text) {
        return String.join(" ", DaliReading.wordsOf(text.toLowerCase(Locale.ROOT))) + " ";
    }
}
