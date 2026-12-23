package tn.esprit.floorlight.commandcenter.domain;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tn.esprit.floorlight.commandcenter.domain.NextStep.AiFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.CompetitionFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.LessonFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.StrategyFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.StressFacts;

/** L'ordre des étapes proposées (F-DSH-03). */
class NextStepPlanTest {

    private static final AiFacts NO_AI =
            new AiFacts(Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty());
    private static final StrategyFacts NO_BACKTEST = new StrategyFacts(Optional.empty(), Optional.empty());
    private static final StressFacts NO_STRESS = new StressFacts(Optional.empty(), Optional.empty(), false);

    private static NextStepPlan.Facts facts(
            Optional<LessonFacts> lesson, Optional<CompetitionFacts> competition, Optional<String> largest) {
        return new NextStepPlan.Facts(lesson, competition, largest, 7, 4, NO_BACKTEST, NO_STRESS, NO_AI);
    }

    @Test
    void theLessonInProgressComesFirstThenTheCompetitionThenTheFiveActions() {
        LessonFacts lesson = new LessonFacts(
                "BEGINNER", "Débutant", Optional.of("lire-un-prix"), Optional.of("Lire un prix"), 4, 12, 3);
        CompetitionFacts competition = new CompetitionFacts(
                UUID.randomUUID(),
                "Concours de décembre",
                "RUNNING",
                Optional.of(3),
                5,
                Instant.parse("2026-12-27T18:00:00Z"));

        List<NextStep> steps = NextStepPlan.of(facts(Optional.of(lesson), Optional.of(competition), Optional.of("KO")));

        assertThat(steps)
                .extracting(NextStep::kind)
                .containsExactly(
                        NextStepKind.LESSON,
                        NextStepKind.COMPETITION,
                        NextStepKind.ANALYZE_INSTRUMENT,
                        NextStepKind.COMPARE_STRATEGIES,
                        NextStepKind.RUN_STRESS_TEST,
                        NextStepKind.EXPLORE_ALLOCATION,
                        NextStepKind.REVIEW_AI_ANALYSIS);
        assertThat(steps.get(2).instrument()).hasValueSatisfying(instrument -> {
            assertThat(instrument.symbol()).isEqualTo("KO");
            assertThat(instrument.isLargestPosition()).isTrue();
        });
        assertThat(steps.get(5).allocation()).hasValueSatisfying(allocation -> {
            assertThat(allocation.positionCount()).isEqualTo(7);
            assertThat(allocation.assetClassCount()).isEqualTo(4);
        });
    }

    @Test
    void withoutLessonOrCompetitionTheActionsComeFirstAndAnIndexStandsInForAPosition() {
        List<NextStep> steps = NextStepPlan.of(facts(Optional.empty(), Optional.empty(), Optional.empty()));

        assertThat(steps.getFirst().kind()).isEqualTo(NextStepKind.ANALYZE_INSTRUMENT);
        assertThat(steps.getFirst().instrument()).hasValueSatisfying(instrument -> {
            assertThat(instrument.symbol()).isEqualTo(NextStepPlan.DEFAULT_INSTRUMENT);
            assertThat(instrument.isLargestPosition()).isFalse();
        });
        assertThat(steps).hasSize(5);
    }
}
