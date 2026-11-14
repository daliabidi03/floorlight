package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.learning.domain.DaliReading.PersonalTopic;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding.Detail;
import tn.esprit.floorlight.learning.domain.DaliUnderstanding.Intent;

/** Ce que le modèle a compris n'est retenu que si chaque valeur est permise (ADR-078 D1). */
class DaliUnderstandingTest {

    @Test
    void aDerjaFollowUpIsKeptReformulatedWithItsQueries() {
        DaliUnderstanding understanding = DaliUnderstanding.validated(
                        "derja",
                        "SITE",
                        "Comment se calcule la VaR ?",
                        List.of("calcul de la VaR", "VaR historique", "VaR paramétrique", "de trop"),
                        null,
                        "short",
                        null,
                        null,
                        null)
                .orElseThrow();

        assertThat(understanding.language()).isEqualTo(DaliLanguage.DERJA);
        assertThat(understanding.intent()).isEqualTo(Intent.SITE);
        assertThat(understanding.queries()).containsExactly("calcul de la VaR", "VaR historique", "VaR paramétrique");
        assertThat(understanding.personalTopic()).isEqualTo(PersonalTopic.NONE);
        assertThat(understanding.detail()).isEqualTo(Detail.SHORT);
        assertThat(understanding.options()).isEmpty();
    }

    @Test
    void anUnknownLanguageOrIntentIsNotKept() {
        assertThat(DaliUnderstanding.validated("es", "SITE", "x", null, null, null, null, null, null))
                .isEmpty();
        assertThat(DaliUnderstanding.validated("fr", "DO_ANYTHING", "x", null, null, null, null, null, null))
                .isEmpty();
        assertThat(DaliUnderstanding.validated(null, null, null, null, null, null, null, null, null))
                .isEmpty();
    }

    @Test
    void aSearchNeedsAQuestionOfReasonableLength() {
        assertThat(DaliUnderstanding.validated("fr", "SITE", "  ", null, null, null, null, null, null))
                .isEmpty();
        assertThat(DaliUnderstanding.validated("fr", "GENERAL", "q".repeat(401), null, null, null, null, null, null))
                .isEmpty();
        // Une salutation n'a pas besoin de question
        assertThat(DaliUnderstanding.validated("en", "small_talk", "", null, null, null, null, "Hi!", null))
                .get()
                .extracting(DaliUnderstanding::reply)
                .isEqualTo("Hi!");
    }

    @Test
    void emptyOrTooLongOptionsAreDroppedAndAtMostThreeKept() {
        DaliUnderstanding understanding = DaliUnderstanding.validated(
                        "fr",
                        "AMBIGUOUS",
                        "",
                        null,
                        "ORDERS",
                        "DETAILED",
                        Arrays.asList(
                                "Un ordre refusé ?", " ", null, "o".repeat(161), "Un graphique vide ?", "A ?", "B ?"),
                        "r".repeat(401),
                        null)
                .orElseThrow();

        assertThat(understanding.options()).containsExactly("Un ordre refusé ?", "Un graphique vide ?", "A ?");
        assertThat(understanding.personalTopic()).isEqualTo(PersonalTopic.ORDERS);
        assertThat(understanding.detail()).isEqualTo(Detail.DETAILED);
        assertThat(understanding.reply()).isEmpty();
    }

    @Test
    void theScopeSaysWhetherTheWholeSiteOrTheOpenPageIsMeant() {
        assertThat(DaliUnderstanding.validated(
                                "derja", "SITE", "Floorlight ?", null, null, null, null, null, "whole_site")
                        .orElseThrow()
                        .scope())
                .isEqualTo(DaliUnderstanding.Scope.WHOLE_SITE);
        assertThat(DaliUnderstanding.validated("fr", "SITE", "Cette page ?", null, null, null, null, null, "AILLEURS")
                        .orElseThrow()
                        .scope())
                .isEqualTo(DaliUnderstanding.Scope.NONE);
    }
}
