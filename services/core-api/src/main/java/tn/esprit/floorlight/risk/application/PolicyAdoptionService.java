package tn.esprit.floorlight.risk.application;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.risk.PolicyAdoption;
import tn.esprit.floorlight.risk.domain.LimitRule;
import tn.esprit.floorlight.risk.domain.LimitRuleChecks;
import tn.esprit.floorlight.risk.domain.LimitSeverity;
import tn.esprit.floorlight.risk.domain.RiskLimitKind;

/**
 * Adopter une politique (EXT-146) : ses règles deviennent les limites du portefeuille, par le même
 * chemin qu'un changement de limites (propriété vérifiée, règles contrôlées, audit).
 */
@Service
class PolicyAdoptionService implements PolicyAdoption {

    /** À la proposition, aucun portefeuille : aucune devise n'est exclue des cibles. */
    private static final String NO_REFERENCE_CURRENCY = "";

    private final RiskLimitService limits;
    private final InstrumentCatalogue catalogue;

    PolicyAdoptionService(RiskLimitService limits, InstrumentCatalogue catalogue) {
        this.limits = limits;
        this.catalogue = catalogue;
    }

    @Override
    @Transactional
    public void adopt(UUID ownerId, Set<String> ownerRoles, UUID portfolioId, List<AdoptedRule> rules) {
        limits.replace(ownerId, ownerRoles, portfolioId, limitRules(rules));
    }

    @Override
    public Optional<RuleProblem> problemOf(List<AdoptedRule> rules) {
        return LimitRuleChecks.problemOf(limitRules(rules), NO_REFERENCE_CURRENCY, this::isTradable)
                .map(problem -> new RuleProblem(problem.code(), problem.detail()));
    }

    private static List<LimitRule> limitRules(List<AdoptedRule> rules) {
        return rules.stream()
                .map(rule -> new LimitRule(
                        RiskLimitKind.valueOf(rule.kind()),
                        rule.target(),
                        rule.threshold(),
                        LimitSeverity.valueOf(rule.severity())))
                .toList();
    }

    private boolean isTradable(String symbol) {
        return catalogue.find(symbol).filter(InstrumentTerms::isTradable).isPresent();
    }
}
