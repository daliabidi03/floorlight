package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.ClosedPositions;
import tn.esprit.floorlight.portfolio.domain.CloseReason;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransaction;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Position;
import tn.esprit.floorlight.portfolio.domain.Positions;
import tn.esprit.floorlight.portfolio.domain.TransactionKind;

/** Les positions fermées par des ordres, avec les frais payés entre leur ouverture et leur fin. */
@Service
@Transactional(readOnly = true)
class ClosedPositionsService implements ClosedPositions {

    private final Positions positions;
    private final PortfolioTransactions transactions;

    ClosedPositionsService(Positions positions, PortfolioTransactions transactions) {
        this.positions = positions;
        this.transactions = transactions;
    }

    @Override
    public List<ClosedPosition> closedByTradingOf(UUID portfolioId) {
        List<PortfolioTransaction> fees = transactions.findByPortfolio(portfolioId).stream()
                .filter(transaction -> transaction.kind() == TransactionKind.FEE)
                .toList();
        return positions.findByPortfolio(portfolioId).stream()
                .filter(ClosedPositionsService::wasClosedByTrading)
                .sorted(Comparator.comparing((Position position) -> closingOf(position))
                        .reversed())
                .map(position -> closedPosition(position, fees))
                .toList();
    }

    private static boolean wasClosedByTrading(Position position) {
        return position.isClosed() && position.closeReason().orElseThrow() == CloseReason.TRADED;
    }

    private static Instant closingOf(Position position) {
        return position.closedAt().orElseThrow();
    }

    private static ClosedPosition closedPosition(Position position, List<PortfolioTransaction> fees) {
        return new ClosedPosition(
                position.id(),
                position.symbol(),
                position.closedQuantity(),
                position.averagePrice(),
                position.averageExitPrice().orElseThrow(),
                position.currency(),
                position.referenceCurrency().name(),
                position.realizedPnl(),
                feesDuring(position, fees),
                position.openedAt(),
                closingOf(position));
    }

    private static BigDecimal feesDuring(Position position, List<PortfolioTransaction> fees) {
        Instant closedAt = closingOf(position);
        return fees.stream()
                .filter(fee -> position.symbol().equals(fee.symbol()))
                .filter(fee -> !fee.occurredAt().isBefore(position.openedAt()))
                .filter(fee -> !fee.occurredAt().isAfter(closedAt))
                .map(fee -> fee.amount().abs())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
