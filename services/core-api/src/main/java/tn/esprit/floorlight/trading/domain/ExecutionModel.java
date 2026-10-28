package tn.esprit.floorlight.trading.domain;

/**
 * Le modèle d'exécution unique (TRD-02, ADR-002 D7), écrit en Python dans {@code libs/execution-model}
 * et servi par market-engine : core-api ne le recopie pas, il l'appelle.
 */
public interface ExecutionModel {

    /** Calcul pur, sans rien enregistrer ; lève {@link ExecutionModelUnavailable} si le service ne répond pas. */
    SimulationOutcome simulate(ExecutionQuery query);

    /** Le service d'exécution ne répond pas (panne, délai dépassé, disjoncteur ouvert). */
    class ExecutionModelUnavailable extends RuntimeException {

        public ExecutionModelUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
