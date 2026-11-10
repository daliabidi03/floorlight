package tn.esprit.floorlight.notifications.domain;

import java.util.Arrays;
import java.util.Optional;
import java.util.Set;

/**
 * Les calculs longs qui méritent une notification (ADR-052 D2) : backtests, stress tests,
 * entraînements et calculs actuariels. Les calculs courts (explications, sentiments) n'en produisent pas.
 */
public enum JobFamily {
    BACKTEST(
            "Backtest",
            Set.of("backtest", "pairs_backtest", "strategy_tuning", "strategy_paths", "strategy_uncertainty")),
    STRESS_TEST("Stress test", Set.of("stress_test", "stress_model_comparison")),
    TRAINING(
            "Entraînement",
            Set.of("trend_training", "asset_score_training", "agent_training", "claim_training", "pricing_training")),
    ACTUARIAL("Calcul actuariel", Set.of("reserving_study", "ruin_simulation"));

    private final String label;
    private final Set<String> kinds;

    JobFamily(String label, Set<String> kinds) {
        this.label = label;
        this.kinds = kinds;
    }

    public String label() {
        return label;
    }

    public static Optional<JobFamily> of(String kind) {
        return Arrays.stream(values())
                .filter(family -> family.kinds.contains(kind))
                .findFirst();
    }
}
