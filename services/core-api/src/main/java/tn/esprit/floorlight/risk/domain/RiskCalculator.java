package tn.esprit.floorlight.risk.domain;

/**
 * Calcul des indicateurs de risque d'une composition de portefeuille (RSK-02). Calcul pur, chez
 * market-engine qui tient l'historique des cours (ADR-012 D13).
 */
public interface RiskCalculator {

    RiskReport report(RiskQuery query);

    /** market-engine ne répond pas, ou pas à temps : rien n'est inventé à la place. */
    class RiskCalculatorUnavailable extends RuntimeException {

        public RiskCalculatorUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
