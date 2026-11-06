package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.PortfolioVisit;
import tn.esprit.floorlight.portfolio.domain.PortfolioVisits;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.TransactionKind;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/** Ouvrir le tableau de bord note la visite et dit ce qui a changé depuis la précédente (UI-02). */
@Service
public class PortfolioVisitService {

    private static final List<TransactionKind> TRADES = List.of(TransactionKind.BUY, TransactionKind.SELL);

    private final Portfolios portfolios;
    private final PortfolioVisits visits;
    private final PortfolioTransactions transactions;
    private final PortfolioValuation valuation;
    private final Clock clock;

    PortfolioVisitService(
            Portfolios portfolios,
            PortfolioVisits visits,
            PortfolioTransactions transactions,
            PortfolioValuation valuation,
            Clock clock) {
        this.portfolios = portfolios;
        this.visits = visits;
        this.transactions = transactions;
        this.valuation = valuation;
        this.clock = clock;
    }

    @Transactional
    public SinceLastVisit record(PortfolioOwner owner, UUID portfolioId) {
        Portfolio portfolio = portfolios
                .findById(portfolioId)
                .filter(found -> found.isOwnedBy(owner.id()))
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        Instant now = clock.instant();
        BigDecimal value = valuation.summarize(portfolio).totalValue();
        PortfolioVisit visit = visits.findByPortfolio(portfolioId)
                .map(found -> {
                    found.record(now, value);
                    return found;
                })
                .orElseGet(() -> new PortfolioVisit(portfolioId, now, value));
        visits.keep(visit);
        Instant previous = visit.previousVisitedAt().orElse(null);
        BigDecimal change = visit.previousTotalValue().map(value::subtract).orElse(BigDecimal.ZERO);
        long trades = previous == null ? 0 : transactions.countSince(portfolioId, previous, TRADES);
        return new SinceLastVisit(previous, change, portfolio.referenceCurrency(), trades);
    }
}
