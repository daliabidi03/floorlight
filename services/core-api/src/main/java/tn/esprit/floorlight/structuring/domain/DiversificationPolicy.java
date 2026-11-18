package tn.esprit.floorlight.structuring.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Une politique de diversification (EXT-145, EXT-146) : des limites proposées par un analyste,
 * validées ou refusées par l'administration ; validée, un trader l'adopte pour un de ses portefeuilles.
 */
public record DiversificationPolicy(
        UUID id,
        UUID authorId,
        String name,
        String description,
        Status status,
        List<Rule> rules,
        Optional<String> reviewNote,
        Instant createdAt) {

    public DiversificationPolicy {
        rules = List.copyOf(rules);
    }

    public enum Status {
        PROPOSED,
        APPROVED,
        REJECTED
    }

    /**
     * Une limite : son type (comme une limite de risque), sa cible ou aucune (la règle générale), son
     * seuil en part du portefeuille et sa nature (« WARN » ou « BLOCK »).
     */
    public record Rule(String kind, Optional<String> target, BigDecimal threshold, String severity) {}

    public DiversificationPolicy reviewed(Status decision, Optional<String> note) {
        return new DiversificationPolicy(id, authorId, name, description, decision, rules, note, createdAt);
    }
}
