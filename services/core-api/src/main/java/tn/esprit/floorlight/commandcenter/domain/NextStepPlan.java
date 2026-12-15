package tn.esprit.floorlight.commandcenter.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import tn.esprit.floorlight.commandcenter.domain.NextStep.AiFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.AllocationFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.CompetitionFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.InstrumentFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.LessonFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.StrategyFacts;
import tn.esprit.floorlight.commandcenter.domain.NextStep.StressFacts;

/**
 * L'ordre des étapes proposées (F-DSH-03, EXT-243, B.5) : d'abord la leçon à reprendre, puis le
 * concours en cours ; ensuite analyser un instrument, comparer des stratégies, lancer un stress
 * test, explorer la répartition, relire une analyse IA. L'écran garde les cinq premières que le rôle
 * peut ouvrir ; chacune porte les données réelles de sa ligne de contexte.
 */
public final class NextStepPlan {

    /** L'indice de référence de la fiche proposée sans position : le S&P 500. */
    public static final String DEFAULT_INSTRUMENT = "SPX";

    /** Ce que l'on sait de l'apprenant pour choisir ses étapes. */
    public record Facts(
            Optional<LessonFacts> lesson,
            Optional<CompetitionFacts> competition,
            Optional<String> largestPosition,
            int positionCount,
            int assetClassCount,
            StrategyFacts strategies,
            StressFacts stressTest,
            AiFacts aiAnalysis) {}

    private NextStepPlan() {}

    public static List<NextStep> of(Facts facts) {
        List<NextStep> steps = new ArrayList<>();
        facts.lesson().map(NextStep::lesson).ifPresent(steps::add);
        facts.competition().map(NextStep::competition).ifPresent(steps::add);
        steps.add(NextStep.instrument(new InstrumentFacts(
                facts.largestPosition().orElse(DEFAULT_INSTRUMENT),
                facts.largestPosition().isPresent())));
        steps.add(NextStep.strategies(facts.strategies()));
        steps.add(NextStep.stressTest(facts.stressTest()));
        steps.add(NextStep.allocation(new AllocationFacts(facts.positionCount(), facts.assetClassCount())));
        steps.add(NextStep.aiAnalysis(facts.aiAnalysis()));
        return List.copyOf(steps);
    }
}
