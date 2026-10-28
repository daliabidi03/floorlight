package tn.esprit.floorlight.risk.application;

import java.util.Optional;
import tn.esprit.floorlight.risk.domain.PreTradeAssessment;

/**
 * Le feu de risque d'un ordre envisagé, et le score de diversification avant et après (RSK-01,
 * RSK-03) ; vides si market-engine ne l'a pas calculé.
 */
public record PreTradeCheck(
        PreTradeAssessment assessment,
        Optional<Integer> diversificationBefore,
        Optional<Integer> diversificationAfter) {}
