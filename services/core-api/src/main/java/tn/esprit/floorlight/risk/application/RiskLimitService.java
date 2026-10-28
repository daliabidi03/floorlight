package tn.esprit.floorlight.risk.application;

import java.time.Clock;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.TradingAccount;
import tn.esprit.floorlight.risk.domain.DefaultRiskLimits;
import tn.esprit.floorlight.risk.domain.LimitRule;
import tn.esprit.floorlight.risk.domain.LimitRuleChecks;
import tn.esprit.floorlight.risk.domain.RiskLimit;
import tn.esprit.floorlight.risk.domain.RiskLimits;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Limites de risque d'un portefeuille (RSK-03, ADR-012 D14) : réglées par son propriétaire, complétées
 * par celles de la plateforme, auditées à chaque changement.
 */
@Service
public class RiskLimitService {

    static final String PORTFOLIO_TARGET = "PORTFOLIO";

    private final RiskLimits limits;
    private final PortfolioLedger portfolios;
    private final InstrumentCatalogue catalogue;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    RiskLimitService(
            RiskLimits limits,
            PortfolioLedger portfolios,
            InstrumentCatalogue catalogue,
            ApplicationEventPublisher events,
            Clock clock) {
        this.limits = limits;
        this.portfolios = portfolios;
        this.catalogue = catalogue;
        this.events = events;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public PortfolioLimits limitsOf(UUID ownerId, UUID portfolioId) {
        TradingAccount account = owned(ownerId, portfolioId);
        List<LimitRule> own = ownRules(portfolioId);
        return new PortfolioLimits(account.referenceCurrency(), own, DefaultRiskLimits.completedWith(own));
    }

    /** Les limites qui s'appliquent au portefeuille, celles de la plateforme comprises. */
    @Transactional(readOnly = true)
    public List<LimitRule> effectiveRules(UUID portfolioId) {
        return DefaultRiskLimits.completedWith(ownRules(portfolioId));
    }

    /** Remplace toutes les limites du portefeuille ; un type sans règle générale reprend celle de la plateforme. */
    @Transactional
    public PortfolioLimits replace(UUID ownerId, Set<String> ownerRoles, UUID portfolioId, List<LimitRule> rules) {
        TradingAccount account = owned(ownerId, portfolioId);
        LimitRuleChecks.problemOf(rules, account.referenceCurrency(), this::isTradable)
                .ifPresent(problem -> {
                    throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
                });
        limits.replace(
                portfolioId,
                rules.stream()
                        .map(rule -> RiskLimit.of(portfolioId, rule, clock.instant()))
                        .toList());
        events.publishEvent(new AuditableAction(
                ownerId,
                ownerRoles,
                AuditAction.RISK_LIMITS_CHANGED,
                PORTFOLIO_TARGET,
                portfolioId.toString(),
                Map.of("limits", String.valueOf(rules.size()))));
        events.publishEvent(new RiskLimitsReplaced(portfolioId, ownerId));
        return new PortfolioLimits(account.referenceCurrency(), rules, DefaultRiskLimits.completedWith(rules));
    }

    private List<LimitRule> ownRules(UUID portfolioId) {
        return limits.findByPortfolio(portfolioId).stream().map(RiskLimit::rule).toList();
    }

    private boolean isTradable(String symbol) {
        return catalogue.find(symbol).filter(InstrumentTerms::isTradable).isPresent();
    }

    private TradingAccount owned(UUID ownerId, UUID portfolioId) {
        return portfolios
                .account(portfolioId, ownerId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
    }
}
