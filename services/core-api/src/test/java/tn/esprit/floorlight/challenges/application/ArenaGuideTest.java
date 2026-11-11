package tn.esprit.floorlight.challenges.application;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.challenges.domain.Challenge;

/** Le guide de l'Arène (EXT-83) répond aux quatre questions et cite les règles appliquées. */
class ArenaGuideTest {

    private final ArenaGuide.Content guide = ArenaGuide.content();

    @Test
    void itAnswersWhatHowWhatInsideAndWhy() {
        assertThat(guide.answers())
                .extracting(ArenaGuide.Answer::question)
                .containsExactly(
                        "Qu'est-ce que l'Arène ?",
                        "Comment ça marche ?",
                        "Qu'y trouve-t-on ?",
                        "Pourquoi un classement ajusté au risque ?");
        assertThat(guide.answers().get(1).answer()).contains("toutes les 60 minutes");
        assertThat(guide.answers().get(2).answer()).contains(Challenge.values().length + " défis");
    }

    @Test
    void eachTabSaysWhereYouAreAndWhatYouWillDo() {
        // Les codes sont ceux des onglets de l'écran (?onglet=)
        assertThat(guide.tabs())
                .extracting(ArenaGuide.Tab::code)
                .containsExactly("concours", "defis", "salle-des-jeux");
        assertThat(guide.tabs()).allSatisfy(tab -> {
            assertThat(tab.purpose()).startsWith("Vous êtes dans");
            assertThat(tab.steps()).isNotEmpty();
        });
    }

    @Test
    void eachChoiceQuotesTheRuleItExplains() {
        assertThat(guide.choices())
                .extracting(ArenaGuide.Choice::choice)
                .contains(
                        "Score = rendement − 50 % de la plus forte baisse",
                        "Un podium à partir de " + Challenge.PODIUM_MIN_PARTICIPANTS + " inscrits");
        assertThat(guide.choices())
                .allSatisfy(choice -> assertThat(choice.why()).isNotBlank());
    }
}
