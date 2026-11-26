package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.portfolio.domain.DayState;
import tn.esprit.floorlight.portfolio.domain.JournalReplay;
import tn.esprit.floorlight.portfolio.domain.PerformanceCalculator;
import tn.esprit.floorlight.portfolio.domain.PerformanceCalculator.PerformanceUnavailable;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.Positions;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Performance d'un portefeuille (UI-05, ADR-012 D19) : le journal est rejoué en états de fin de
 * journée, que market-engine valorise aux clôtures historiques ; le P&L vient des positions.
 *
 * <p>La base est lue dans une transaction courte, refermée avant l'appel à market-engine (AUD-21,
 * EXT-241) : sous charge, cet appel prend plusieurs secondes, et garder la connexion pendant ce temps
 * épuisait le pool de PostgreSQL ; toutes les autres pages répondaient alors 500.
 */
@Service
public class PerformanceService {

    private final Portfolios portfolios;
    private final PortfolioTransactions transactions;
    private final Positions positions;
    private final PortfolioValuation valuation;
    private final PerformanceCalculator calculator;
    private final TransactionTemplate readOnlyTransaction;

    PerformanceService(
            Portfolios portfolios,
            PortfolioTransactions transactions,
            Positions positions,
            PortfolioValuation valuation,
            PerformanceCalculator calculator,
            PlatformTransactionManager transactionManager) {
        this.portfolios = portfolios;
        this.transactions = transactions;
        this.positions = positions;
        this.valuation = valuation;
        this.calculator = calculator;
        this.readOnlyTransaction = new TransactionTemplate(transactionManager);
        this.readOnlyTransaction.setReadOnly(true);
        // Le journal, les positions et le réalisé décrivent le même état, même si un ordre passe entre
        // deux lectures (en lecture seule, PostgreSQL ne refuse jamais une telle transaction)
        this.readOnlyTransaction.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    }

    /** Ce que la base dit du portefeuille, lu d'un seul instantané (lecture répétable). */
    private record Reading(
            Portfolio portfolio,
            List<DayState> states,
            BigDecimal realized,
            BigDecimal unrealized,
            boolean isComplete) {}

    public PortfolioPerformance performanceOf(UUID ownerId, UUID portfolioId) {
        Reading reading = readOnlyTransaction.execute(status -> read(ownerId, portfolioId));
        Portfolio portfolio = reading.portfolio();
        PerformanceCurve curve;
        try {
            // Une réinitialisation remet les liquidités au capital initial : c'est la valeur d'ouverture
            curve = calculator.curve(
                    portfolio.referenceCurrency().name(), portfolio.initialCapital(), reading.states());
        } catch (PerformanceUnavailable unavailable) {
            throw new BusinessException(
                    Kind.UNAVAILABLE,
                    "PERFORMANCE_UNAVAILABLE",
                    "Le calcul de la performance est indisponible pour le moment : réessayez dans un instant.");
        }
        return new PortfolioPerformance(
                portfolio.referenceCurrency(), curve, reading.realized(), reading.unrealized(), reading.isComplete());
    }

    private Reading read(UUID ownerId, UUID portfolioId) {
        Portfolio portfolio = portfolios
                .findById(portfolioId)
                .filter(found -> found.isOwnedBy(ownerId))
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        List<DayState> states = JournalReplay.dayStates(transactions.findByPortfolio(portfolioId));
        List<PositionView> open = valuation.valueOpenPositions(portfolio);
        BigDecimal unrealized =
                open.stream().flatMap(view -> view.unrealizedPnl().stream()).reduce(BigDecimal.ZERO, BigDecimal::add);
        return new Reading(
                portfolio,
                states,
                realizedSince(portfolioId, portfolio.resetAt().orElse(Instant.EPOCH)),
                unrealized,
                open.stream().allMatch(view -> view.unrealizedPnl().isPresent()));
    }

    /** P&L réalisé des positions ouvertes depuis la dernière réinitialisation, fermées ou non. */
    private BigDecimal realizedSince(UUID portfolioId, Instant since) {
        return positions.findByPortfolio(portfolioId).stream()
                .filter(position -> position.openedAt().isAfter(since))
                .map(Position::realizedPnl)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
