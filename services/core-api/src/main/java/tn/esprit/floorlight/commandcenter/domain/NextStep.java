package tn.esprit.floorlight.commandcenter.domain;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

/**
 * Une étape proposée par « Votre prochaine étape » (EXT-243, B.5), avec les données de sa ligne de
 * contexte. Jamais une recommandation d'achat ou de vente : un lien vers un écran. Un seul des
 * détails est présent : celui de son type.
 */
public record NextStep(
        NextStepKind kind,
        Optional<LessonFacts> lesson,
        Optional<CompetitionFacts> competition,
        Optional<InstrumentFacts> instrument,
        Optional<StrategyFacts> strategies,
        Optional<StressFacts> stressTest,
        Optional<AllocationFacts> allocation,
        Optional<AiFacts> aiAnalysis) {

    /**
     * @param courseLevel {@code BEGINNER}, {@code INTERMEDIATE} ou {@code ADVANCED}
     * @param lessonSlug vide pour l'évaluation du parcours
     */
    public record LessonFacts(
            String courseLevel,
            String courseTitle,
            Optional<String> lessonSlug,
            Optional<String> lessonTitle,
            int position,
            int lessonCount,
            int passedCount) {}

    /** @param rank vide avant le départ */
    public record CompetitionFacts(
            UUID competitionId,
            String title,
            String status,
            Optional<Integer> rank,
            int participantCount,
            Instant endsAt) {}

    /** @param isLargestPosition la plus grande position du portefeuille ; sinon l'indice de référence */
    public record InstrumentFacts(String symbol, boolean isLargestPosition) {}

    /** @param lastBacktestName vide s'il n'a encore lancé aucun backtest */
    public record StrategyFacts(Optional<String> lastBacktestName, Optional<String> lastBacktestId) {}

    /** @param isPublished le dernier stress test publié, pour qui ne lance pas les siens */
    public record StressFacts(Optional<String> lastTitle, Optional<String> lastRunId, boolean isPublished) {}

    public record AllocationFacts(int positionCount, int assetClassCount) {}

    /** @param kind {@code PREDICTION} ou {@code AGENT} */
    public record AiFacts(
            Optional<String> kind, Optional<String> symbol, Optional<String> reference, Optional<Instant> at) {}

    static NextStep lesson(LessonFacts facts) {
        return new NextStep(
                NextStepKind.LESSON,
                Optional.of(facts),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
    }

    static NextStep competition(CompetitionFacts facts) {
        return new NextStep(
                NextStepKind.COMPETITION,
                Optional.empty(),
                Optional.of(facts),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
    }

    static NextStep instrument(InstrumentFacts facts) {
        return new NextStep(
                NextStepKind.ANALYZE_INSTRUMENT,
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
    }

    static NextStep strategies(StrategyFacts facts) {
        return new NextStep(
                NextStepKind.COMPARE_STRATEGIES,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
    }

    static NextStep stressTest(StressFacts facts) {
        return new NextStep(
                NextStepKind.RUN_STRESS_TEST,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts),
                Optional.empty(),
                Optional.empty());
    }

    static NextStep allocation(AllocationFacts facts) {
        return new NextStep(
                NextStepKind.EXPLORE_ALLOCATION,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts),
                Optional.empty());
    }

    static NextStep aiAnalysis(AiFacts facts) {
        return new NextStep(
                NextStepKind.REVIEW_AI_ANALYSIS,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(facts));
    }
}
