package tn.esprit.floorlight.risk.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

/**
 * Feu de risque d'un ordre envisagé (RSK-01) : score de 0 à 100, couleur, limites avant et après,
 * trois raisons en langage simple ; bloqué si une limite bloquante est franchie et aggravée, ou si
 * les liquidités manquent.
 *
 * @param trade l'ordre évalué, son montant au prix donné dans la devise du portefeuille
 * @param usages chaque limite concernée par l'ordre, de la plus sollicitée à la moins sollicitée
 * @param var VaR avant et après ; vide si market-engine ne l'a pas calculée (historique trop court,
 *     service indisponible)
 * @param cashShortfall montant qui manque pour un achat, dans la devise du portefeuille
 */
public record PreTradeAssessment(
        int score,
        RiskLight light,
        boolean isBlocked,
        List<LimitUsage> usages,
        List<String> reasons,
        TradeIntent trade,
        Composition before,
        Composition after,
        Optional<VarChange> var,
        Optional<BigDecimal> cashShortfall) {

    public PreTradeAssessment {
        usages = List.copyOf(usages);
        reasons = List.copyOf(reasons);
    }

    /** La première raison qui bloque l'ordre, pour le refus. */
    public Optional<String> blockingReason() {
        return isBlocked ? reasons.stream().findFirst() : Optional.empty();
    }
}
