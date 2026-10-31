package tn.esprit.floorlight.risk.domain;

import java.util.List;

/**
 * Calcul des indicateurs de risque d'une composition de portefeuille (RSK-02). Calcul pur, chez
 * market-engine qui tient l'historique des cours (ADR-012 D13).
 */
public interface RiskCalculator {

    RiskReport report(RiskQuery query);

    /** Avant et après un ordre envisagé, en un seul calcul (historiques lus une fois). */
    RiskComparison compare(RiskQuery before, RiskQuery after);

    /**
     * Plusieurs portefeuilles en un seul calcul (veille du marché, ADR-012 D17) : leurs historiques
     * sont lus ensemble. Un rapport par composition, dans le même ordre.
     */
    List<RiskReport> reportAll(List<RiskQuery> queries);

    /** market-engine ne répond pas, ou pas à temps : rien n'est inventé à la place. */
    class RiskCalculatorUnavailable extends RuntimeException {

        public RiskCalculatorUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
