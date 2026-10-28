package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioRules;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.ReferenceCurrency;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Portefeuilles de l'utilisateur connecté (TRD-04, OBJ-04) : ouverture, liste, renommage,
 * réinitialisation. Un utilisateur ne voit que les siens : celui d'un autre est « introuvable ».
 */
@Service
public class PortfolioService {

    static final String PORTFOLIO_TARGET = "PORTFOLIO";

    private final Portfolios portfolios;
    private final PortfolioTransactions transactions;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    PortfolioService(
            Portfolios portfolios, PortfolioTransactions transactions, ApplicationEventPublisher events, Clock clock) {
        this.portfolios = portfolios;
        this.transactions = transactions;
        this.events = events;
        this.clock = clock;
    }

    @Transactional
    public PortfolioSummary open(
            PortfolioOwner owner, String name, ReferenceCurrency currency, BigDecimal initialCapital) {
        if (portfolios.countByOwner(owner.id()) >= PortfolioRules.MAX_PORTFOLIOS_PER_USER) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "PORTFOLIO_LIMIT_REACHED",
                    "Vous avez déjà " + PortfolioRules.MAX_PORTFOLIOS_PER_USER
                            + " portefeuilles : réinitialisez-en un plutôt que d'en ouvrir un autre.");
        }
        requireFreeName(owner, name);
        Instant now = clock.instant();
        Portfolio portfolio =
                portfolios.save(Portfolio.open(UUID.randomUUID(), owner.id(), name, currency, initialCapital, now));
        transactions.append(PortfolioTransaction.initialCapital(UUID.randomUUID(), portfolio, now));
        audit(
                owner,
                AuditAction.PORTFOLIO_OPENED,
                portfolio,
                Map.of(
                        "currency",
                        currency.name(),
                        "initialCapital",
                        portfolio.initialCapital().toPlainString()));
        return PortfolioSummary.cashOnly(portfolio);
    }

    @Transactional(readOnly = true)
    public List<PortfolioSummary> list(PortfolioOwner owner) {
        return portfolios.findByOwner(owner.id()).stream()
                .map(PortfolioSummary::cashOnly)
                .toList();
    }

    @Transactional(readOnly = true)
    public PortfolioSummary get(PortfolioOwner owner, UUID portfolioId) {
        return PortfolioSummary.cashOnly(owned(owner, portfolioId));
    }

    @Transactional
    public PortfolioSummary rename(PortfolioOwner owner, UUID portfolioId, String name) {
        Portfolio portfolio = owned(owner, portfolioId);
        if (!portfolio.name().equalsIgnoreCase(name.strip())) {
            requireFreeName(owner, name);
        }
        portfolio.rename(name);
        return PortfolioSummary.cashOnly(portfolio);
    }

    /** Liquidités remises au capital initial ; le journal garde tout et note la réinitialisation. */
    @Transactional
    public PortfolioSummary reset(PortfolioOwner owner, UUID portfolioId) {
        Portfolio portfolio = portfolios
                .lockById(portfolioId)
                .filter(found -> found.isOwnedBy(owner.id()))
                .orElseThrow(() -> notFound(portfolioId));
        BigDecimal cashBefore = portfolio.cash();
        Instant now = clock.instant();
        portfolio.reset(now);
        transactions.append(PortfolioTransaction.reset(UUID.randomUUID(), portfolio, cashBefore, now));
        audit(owner, AuditAction.PORTFOLIO_RESET, portfolio, Map.of("cashBefore", cashBefore.toPlainString()));
        return PortfolioSummary.cashOnly(portfolio);
    }

    @Transactional(readOnly = true)
    public List<PortfolioTransaction> transactions(PortfolioOwner owner, UUID portfolioId) {
        return transactions.findByPortfolio(owned(owner, portfolioId).id());
    }

    private Portfolio owned(PortfolioOwner owner, UUID portfolioId) {
        return portfolios
                .findById(portfolioId)
                .filter(portfolio -> portfolio.isOwnedBy(owner.id()))
                .orElseThrow(() -> notFound(portfolioId));
    }

    private void requireFreeName(PortfolioOwner owner, String name) {
        if (name != null && portfolios.existsByOwnerAndName(owner.id(), name.strip())) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION, "PORTFOLIO_NAME_TAKEN", "Vous avez déjà un portefeuille de ce nom.");
        }
    }

    private void audit(PortfolioOwner owner, AuditAction action, Portfolio portfolio, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                owner.id(),
                owner.roles(),
                action,
                PORTFOLIO_TARGET,
                portfolio.id().toString(),
                details));
    }

    private static BusinessException notFound(UUID portfolioId) {
        return new BusinessException(
                Kind.NOT_FOUND,
                "PORTFOLIO_NOT_FOUND",
                "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
    }
}
