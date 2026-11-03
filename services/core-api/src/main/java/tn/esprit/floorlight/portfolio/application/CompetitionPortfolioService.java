package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.CompetitionPortfolios;
import tn.esprit.floorlight.portfolio.TradingWindow;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioRules;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;

/** Portefeuilles de concours de l'Arène (ADR-026 D1). */
@Service
class CompetitionPortfolioService implements CompetitionPortfolios {

    private static final String PORTFOLIO_TARGET = "PORTFOLIO";
    /** Au-delà, le nom serait encore pris : le propriétaire a trop de portefeuilles du même nom. */
    private static final int MAX_NAME_ATTEMPTS = 50;

    private final Portfolios portfolios;
    private final PortfolioTransactions transactions;
    private final PortfolioValuation valuation;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    CompetitionPortfolioService(
            Portfolios portfolios,
            PortfolioTransactions transactions,
            PortfolioValuation valuation,
            ApplicationEventPublisher events,
            Clock clock) {
        this.portfolios = portfolios;
        this.transactions = transactions;
        this.valuation = valuation;
        this.events = events;
        this.clock = clock;
    }

    @Override
    @Transactional(propagation = Propagation.MANDATORY)
    public UUID open(
            UUID ownerId,
            Set<String> ownerRoles,
            String name,
            String referenceCurrency,
            BigDecimal initialCapital,
            TradingWindow window) {
        Instant now = clock.instant();
        Portfolio portfolio = portfolios.saveAndFlush(Portfolio.openForCompetition(
                UUID.randomUUID(),
                ownerId,
                freeName(ownerId, name),
                ReferenceCurrency.valueOf(referenceCurrency),
                initialCapital,
                now,
                window.opensAt(),
                window.closesAt()));
        transactions.append(PortfolioTransaction.initialCapital(UUID.randomUUID(), portfolio, now));
        events.publishEvent(new AuditableAction(
                ownerId,
                ownerRoles,
                AuditAction.PORTFOLIO_OPENED,
                PORTFOLIO_TARGET,
                portfolio.id().toString(),
                Map.of(
                        "kind",
                        portfolio.kind().name(),
                        "currency",
                        referenceCurrency,
                        "initialCapital",
                        portfolio.initialCapital().toPlainString())));
        return portfolio.id();
    }

    @Override
    @Transactional(readOnly = true)
    public Map<UUID, BigDecimal> totalValues(Collection<UUID> portfolioIds) {
        return portfolioIds.stream()
                .distinct()
                .flatMap(id -> portfolios.findById(id).stream())
                .collect(Collectors.toMap(
                        Portfolio::id,
                        portfolio -> valuation.summarize(portfolio).totalValue()));
    }

    /** « Nom », sinon « Nom (2) », « Nom (3) »… au plus 60 caractères. */
    private String freeName(UUID ownerId, String name) {
        String base = truncated(name.strip(), PortfolioRules.MAX_NAME_LENGTH);
        if (!portfolios.existsByOwnerAndName(ownerId, base)) {
            return base;
        }
        for (int attempt = 2; attempt <= MAX_NAME_ATTEMPTS; attempt++) {
            String suffix = " (" + attempt + ")";
            String candidate = truncated(base, PortfolioRules.MAX_NAME_LENGTH - suffix.length()) + suffix;
            if (!portfolios.existsByOwnerAndName(ownerId, candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("aucun nom libre pour " + name);
    }

    private static String truncated(String text, int length) {
        return text.length() <= length ? text : text.substring(0, length).strip();
    }
}
