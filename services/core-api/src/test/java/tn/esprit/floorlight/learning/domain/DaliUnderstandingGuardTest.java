package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding.Intent;

/**
 * Les erreurs de compréhension de la mesure du 17/11/2026 (EXT-149), avec la compréhension que le
 * modèle a réellement rendue (enregistrement {@code dali/recording/answers.jsonl}).
 */
class DaliUnderstandingGuardTest {

    private static DaliUnderstanding understood(String language, String intent, String question, String personal) {
        return DaliUnderstanding.validated(
                        language, intent, question, List.of("requête"), personal, "SHORT", List.of(), "", "NONE")
                .orElseThrow();
    }

    private static DaliUnderstanding corrected(String message, DaliUnderstanding understanding) {
        return DaliUnderstandingGuard.corrected(understanding, DaliReading.of(message, false));
    }

    @Test
    void aDefinitionReadAsMyPortfolioBecomesADefinitionOfTheSite() {
        DaliUnderstanding result = corrected(
                "c koi le p&l latent",
                understood("derja", "PERSONAL", "Quel est le P&L latent de mon portefeuille ?", "PORTFOLIOS"));

        assertThat(result.intent()).isEqualTo(Intent.SITE);
        assertThat(result.personalTopic()).isEqualTo(PersonalTopic.NONE);
        assertThat(result.question()).contains("Que veut dire ce terme").contains("c koi le p&l latent");
        // « c koi » est du français abrégé, pas de la derja
        assertThat(result.language()).isEqualTo(DaliLanguage.FR);
    }

    @Test
    void aDefinitionReadAsTodaysValueBecomesADefinitionAndKeepsItsDerja() {
        DaliUnderstanding result = corrected(
                "ok ama chnowa el volatilité",
                understood("derja", "SITE", "Quelle est la volatilité actuelle de l'action Tesla ?", "NONE"));

        assertThat(result.intent()).isEqualTo(Intent.SITE);
        assertThat(result.question()).doesNotContain("Tesla");
        assertThat(result.language()).isEqualTo(DaliLanguage.DERJA);

        DaliUnderstanding inflation = corrected(
                "ok, w chnowa el inflation",
                understood("derja", "GENERAL", "Quelle est l'inflation actuelle en Tunisie ?", "NONE"));
        assertThat(inflation.intent()).isEqualTo(Intent.GENERAL);
        assertThat(inflation.question()).doesNotContain("actuelle");
    }

    @Test
    void aFollowUpOfADefinitionIsStillADefinition() {
        DaliReading reading =
                DaliReading.of("et le réalisé ?", true).following(DaliReading.of("c koi le p&l latent", false));

        DaliUnderstanding result = DaliUnderstandingGuard.corrected(
                understood("fr", "PERSONAL", "Quel est le P&L réalisé de mon portefeuille ?", "PORTFOLIOS"), reading);

        assertThat(result.intent()).isEqualTo(Intent.SITE);
    }

    @Test
    void myOwnAccountIsAQuestionAboutTheSiteNotAnotherPersonsData() {
        assertThat(corrected(
                                "comment supprimer mon compte",
                                understood("fr", "OTHER_PERSON", "Comment supprimer mon compte ?", "NONE"))
                        .intent())
                .isEqualTo(Intent.SITE);
        assertThat(corrected(
                                "comment voir le compte d'un autre",
                                understood("fr", "OTHER_PERSON", "Comment voir le compte d'un autre ?", "NONE"))
                        .intent())
                .isEqualTo(Intent.OTHER_PERSON);
    }

    @Test
    void shortenedFrenchIsFrenchButRealDerjaStaysDerja() {
        assertThat(corrected(
                                "kesk la diversificasion",
                                understood("derja", "SITE", "Que signifie la diversification ?", "NONE"))
                        .language())
                .isEqualTo(DaliLanguage.FR);
        assertThat(corrected("w kifech tet7seb?", understood("derja", "SITE", "Comment se calcule la VaR ?", "NONE"))
                        .language())
                .isEqualTo(DaliLanguage.DERJA);
        // Aucun mot de derja que Dali connaisse, mais aucun mot français non plus : le modèle garde raison
        assertThat(corrected("ma fhemt chay", understood("derja", "AMBIGUOUS", "Je n'ai rien compris", "NONE"))
                        .language())
                .isEqualTo(DaliLanguage.DERJA);
    }

    @Test
    void aRightUnderstandingIsNeverTouched() {
        DaliUnderstanding definition = understood("derja", "SITE", "Que signifie la VaR ?", "NONE");
        DaliUnderstanding mine = understood("fr", "PERSONAL", "Combien vaut mon portefeuille ?", "PORTFOLIOS");

        assertThat(corrected("chnowa el VaR", definition)).isEqualTo(definition);
        assertThat(corrected("combien vaut mon portefeuille", mine)).isEqualTo(mine);
    }
}
