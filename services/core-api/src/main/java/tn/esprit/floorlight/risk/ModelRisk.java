package tn.esprit.floorlight.risk;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

/**
 * API du module « Risque » pour les portefeuilles modèles (EXT-145) : mesurer une composition qui ne
 * détient rien, sur un nominal, avec le même rapport que pour un vrai portefeuille. Lecture.
 */
public interface ModelRisk {

    /** Le nominal sur lequel un modèle est mesuré, dans sa devise. */
    BigDecimal NOMINAL = new BigDecimal("100000");

    ModelRiskSummary measure(String referenceCurrency, List<ModelWeight> weights);

    /** Un instrument et sa part du modèle : 0,25 = 25 %. */
    record ModelWeight(String symbol, BigDecimal weight) {}

    /**
     * Ce qu'un modèle vaut en risque et en diversification.
     *
     * @param status {@code COMPLETE}, {@code NO_POSITION} ou {@code HISTORY_TOO_SHORT}
     * @param historicalVarRatio VaR historique 95 % à 1 jour, en part du nominal
     */
    record ModelRiskSummary(
            String status,
            int observations,
            Optional<Double> annualizedVolatility,
            Optional<Double> historicalVarRatio,
            Optional<Double> maxDrawdown,
            Optional<Double> sharpeRatio,
            Optional<Double> effectivePositions,
            Optional<Integer> diversificationScore,
            Optional<Double> diversificationRatio,
            List<AllocationGroup> allocations,
            boolean hasSyntheticHistory) {

        public ModelRiskSummary {
            allocations = List.copyOf(allocations);
        }
    }

    record AllocationGroup(String dimension, List<AllocationLine> lines) {

        public AllocationGroup {
            lines = List.copyOf(lines);
        }
    }

    record AllocationLine(String key, String label, double weight) {}
}
