package tn.esprit.floorlight.learning.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.shared.BusinessException;

/** Règles de l'éditeur des contenus (ADM-03, ADR-027) : cycle de vie, identifiants, seuils. */
class LearningContentRulesTest {

    @Test
    void aLessonIsPublishedOnlyWithAQuizOfFiveQuestions() {
        assertThatThrownBy(() -> LessonLifecycle.publish(LessonStatus.DRAFT, 4))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("au moins 5 questions ; celle-ci en a 4");
        assertThat(LessonLifecycle.publish(LessonStatus.DRAFT, 5)).isEqualTo(LessonStatus.PUBLISHED);
        // Rétablir une leçon archivée, c'est la republier : même exigence
        assertThat(LessonLifecycle.publish(LessonStatus.ARCHIVED, 6)).isEqualTo(LessonStatus.PUBLISHED);
        assertThatThrownBy(() -> LessonLifecycle.publish(LessonStatus.PUBLISHED, 5))
                .hasMessageContaining("déjà publiée");
        assertThat(LessonLifecycle.archive(LessonStatus.DRAFT, 6)).isEqualTo(LessonStatus.ARCHIVED);
        // FOR-01 : un parcours garde au moins 6 leçons publiées
        assertThat(LessonLifecycle.archive(LessonStatus.PUBLISHED, 7)).isEqualTo(LessonStatus.ARCHIVED);
        assertThatThrownBy(() -> LessonLifecycle.archive(LessonStatus.PUBLISHED, 6))
                .hasMessageContaining("au moins 6 leçons publiées");
        assertThatThrownBy(() -> LessonLifecycle.archive(LessonStatus.ARCHIVED, 8))
                .hasMessageContaining("déjà archivée");
    }

    @Test
    void aPublishedQuizNeverDropsUnderFiveQuestions() {
        assertThatThrownBy(() -> LessonLifecycle.requireQuestionCanBeArchived(LessonStatus.PUBLISHED, 5))
                .hasMessageContaining("ajoutez-en une avant d'en retirer une");
        assertThatCode(() -> LessonLifecycle.requireQuestionCanBeArchived(LessonStatus.PUBLISHED, 6))
                .doesNotThrowAnyException();
        // Un brouillon n'est pas montré : on peut y retirer des questions librement
        assertThatCode(() -> LessonLifecycle.requireQuestionCanBeArchived(LessonStatus.DRAFT, 1))
                .doesNotThrowAnyException();
    }

    @Test
    void anIdentifierComesFromTheTitleWithoutAccentsAndIsNeverReused() {
        assertThat(Slugs.fromTitle("L'effet de levier, expliqué !", Set.of())).isEqualTo("l-effet-de-levier-explique");
        assertThat(Slugs.fromTitle("Les ordres", Set.of("les-ordres", "les-ordres-2")))
                .isEqualTo("les-ordres-3");
        assertThat(Slugs.fromTitle("???", Set.of())).isEqualTo("lecon");
        assertThat(Slugs.fromTitle("a".repeat(80), Set.of())).hasSize(60);
    }

    @Test
    void exerciseThresholdsStayWithinReach() {
        SimulatorLink link = new SimulatorLink("Ouvrir le ticket", "/trade");
        assertThatCode(() -> stopLoss(link, "4", "6")).doesNotThrowAnyException();
        assertThatThrownBy(() -> stopLoss(link, "6", "4"))
                .hasMessageContaining("le minimum doit rester sous le maximum");
        assertThatThrownBy(() -> stopLoss(link, "0", "6")).hasMessageContaining("hors des bornes");
        assertThatThrownBy(() -> stopLoss(link, "4", "95")).hasMessageContaining("hors des bornes");
        assertThatThrownBy(() -> new Exercise(
                        "trois-classes",
                        "diversifier",
                        "Trois classes",
                        "Achetez trois classes d'actifs.",
                        ExerciseCheck.ASSET_CLASSES_IN_ONE_PORTFOLIO,
                        Map.of("count", new BigDecimal("2.5")),
                        null,
                        link))
                .hasMessageContaining("« count » hors des bornes");
        // Un seuil inconnu de la vérification est refusé, comme un seuil manquant
        assertThatThrownBy(() -> new Exercise(
                        "achat",
                        "les-ordres",
                        "Achat",
                        "Achetez au marché.",
                        ExerciseCheck.MARKET_BUY_FILLED,
                        Map.of("minPercent", BigDecimal.ONE),
                        null,
                        link))
                .hasMessageContaining("seuils attendus []");
    }

    private static Exercise stopLoss(SimulatorLink link, String min, String max) {
        return new Exercise(
                "stop-loss",
                "proteger",
                "Un stop-loss",
                "Posez un stop-loss.",
                ExerciseCheck.STOP_LOSS_BETWEEN,
                Map.of("minPercent", new BigDecimal(min), "maxPercent", new BigDecimal(max)),
                null,
                link);
    }
}
