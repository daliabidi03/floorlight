package tn.esprit.floorlight.risk;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * API du module « Risque » pour adopter une politique de diversification (EXT-146) : ses règles
 * remplacent les limites du portefeuille, vérifiées et auditées comme un changement de limites.
 * Aucun ordre n'est passé.
 */
public interface PolicyAdoption {

    void adopt(UUID ownerId, Set<String> ownerRoles, UUID portfolioId, List<AdoptedRule> rules);

    /**
     * Le premier problème des règles, avec les contrôles des limites (cibles connues, seuils, doublons),
     * avant qu'une politique soit proposée. La devise du portefeuille, inconnue ici, est revérifiée à
     * l'adoption.
     */
    Optional<RuleProblem> problemOf(List<AdoptedRule> rules);

    /** Un refus : un code stable et une phrase. */
    record RuleProblem(String code, String detail) {}

    /** Une limite de la politique : type, cible ou aucune, seuil en part, nature. */
    record AdoptedRule(String kind, Optional<String> target, BigDecimal threshold, String severity) {}
}
