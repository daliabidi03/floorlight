package tn.esprit.floorlight.audit;

import java.util.Map;
import java.util.UUID;

/**
 * Une action reçue d'un autre service vient d'entrer au journal (ADR-007 D12) : publiée dans la même
 * transaction, une seule fois par action (doublons ignorés). Les notifications y lisent les niveaux
 * réussis de la Salle des jeux (ADR-052 D2).
 */
public record ExternalActionRecorded(String service, String action, UUID actorId, Map<String, String> details) {

    public ExternalActionRecorded {
        details = Map.copyOf(details);
    }
}
