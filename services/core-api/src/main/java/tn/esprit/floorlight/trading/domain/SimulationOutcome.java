package tn.esprit.floorlight.trading.domain;

import java.time.Instant;
import java.util.Optional;

/**
 * Réponse du modèle d'exécution : une exécution (totale ou partielle), ou la raison de l'attente.
 *
 * @param sessionClosesAt clôture de la journée de bourse en cours, ou de la prochaine : fin d'un
 *     ordre « jour » (ADR-012 D4)
 */
public record SimulationOutcome(
        Optional<SimulatedFill> fill,
        Optional<WaitReason> waitReason,
        boolean isStopTriggered,
        String modelVersion,
        int parametersVersion,
        Instant sessionClosesAt) {}
