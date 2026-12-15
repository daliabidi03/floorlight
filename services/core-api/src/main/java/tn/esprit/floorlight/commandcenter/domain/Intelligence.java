package tn.esprit.floorlight.commandcenter.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Les aperçus de l'« Espace d'intelligence » (EXT-243, B.6), tirés des analyses de l'apprenant :
 * chacun vide s'il n'a rien encore, ou si son rôle ne lit pas cette analyse. L'écran montre alors
 * un exemple marqué « Exemple » et un lien pour commencer.
 */
public record Intelligence(
        Optional<BacktestPreview> backtest,
        Optional<PredictionPreview> prediction,
        Optional<AgentPreview> agent,
        Optional<StressPreview> stressTest,
        Optional<ModelPreview> model) {

    public static Intelligence none() {
        return new Intelligence(
                Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty(), Optional.empty());
    }

    /** Le dernier backtest : chaque stratégie, l'achat-conservation compris. */
    public record BacktestPreview(
            String id,
            String name,
            String symbol,
            String currency,
            LocalDate firstDay,
            LocalDate lastDay,
            boolean isSynthetic,
            List<StrategyLine> strategies) {
        public BacktestPreview {
            strategies = List.copyOf(strategies);
        }
    }

    /**
     * @param isBuyAndHold la référence de la comparaison
     * @param points la valeur de la stratégie, en base 100 au départ, en quelques points
     */
    public record StrategyLine(String name, boolean isBuyAndHold, double totalReturn, List<Double> points) {
        public StrategyLine {
            points = List.copyOf(points);
        }
    }

    /**
     * La dernière prédiction, avec son intervalle (CLAUDE.md §10).
     *
     * @param direction {@code UP}, {@code DOWN} ou {@code FLAT}
     * @param intervalLevel niveau de l'intervalle, 0,8 pour 80 %
     */
    public record PredictionPreview(
            String id,
            String symbol,
            Instant createdAt,
            LocalDate lastDay,
            double lastClose,
            String currency,
            int horizonSessions,
            String direction,
            double expectedChange,
            double lowerChange,
            double upperChange,
            double intervalLevel,
            int modelVersion,
            String modelLabel) {}

    /** Le dernier entraînement de l'agent, face à l'achat-conservation sur la période de test. */
    public record AgentPreview(
            String id,
            String symbol,
            String algorithm,
            Instant computedAt,
            Optional<Double> agentReturn,
            Optional<Double> buyAndHoldReturn,
            boolean isSynthetic) {}

    /**
     * Le dernier stress test lu : le sien pour qui en lance, sinon le dernier publié.
     *
     * @param minimumSolvency le minimum de solvabilité de la BCT (circulaire n° 2018-06)
     */
    public record StressPreview(
            String runId,
            String title,
            String scenarioName,
            Instant computedAt,
            boolean isPublished,
            double minimumSolvency,
            List<BankSolvency> banks) {
        public StressPreview {
            banks = List.copyOf(banks);
        }
    }

    /** @param worstSolvency le ratio de solvabilité au point le plus bas de l'horizon */
    public record BankSolvency(String code, String name, double startSolvency, double worstSolvency) {}

    /** Le dernier modèle de portefeuille publié, en mosaïque. */
    public record ModelPreview(UUID id, String name, String referenceCurrency, List<ModelLine> lines) {
        public ModelPreview {
            lines = List.copyOf(lines);
        }
    }

    public record ModelLine(String symbol, BigDecimal weight) {}
}
