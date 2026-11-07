package tn.esprit.floorlight.trading.application;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.ClosedPositions;
import tn.esprit.floorlight.portfolio.ClosedPositions.ClosedPosition;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.domain.ExecutionHistory;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryLine;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryPage;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;
import tn.esprit.floorlight.trading.domain.HistorySortField;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.PortfolioDebrief;
import tn.esprit.floorlight.trading.domain.PositionReview;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.Protections;
import tn.esprit.floorlight.trading.domain.TradingHabits;

/**
 * Le coach de débriefing (EXT-03) : chaque position fermée rapprochée de ses exécutions et de ses
 * protections. Tout est relu à la demande : rien de nouveau n'est enregistré.
 */
@Service
@Transactional(readOnly = true)
public class DebriefService {

    /** Les dernières positions fermées : assez pour lire des habitudes, sans relire des années. */
    static final int MAX_REVIEWED_POSITIONS = 100;

    private static final int HISTORY_PAGE_SIZE = 200;

    private final ClosedPositions closedPositions;
    private final PortfolioLedger portfolios;
    private final ExecutionHistory history;
    private final Protections protections;

    public DebriefService(
            ClosedPositions closedPositions,
            PortfolioLedger portfolios,
            ExecutionHistory history,
            Protections protections) {
        this.closedPositions = closedPositions;
        this.portfolios = portfolios;
        this.history = history;
        this.protections = protections;
    }

    public PortfolioDebrief debriefOf(UUID ownerId, UUID portfolioId) {
        if (portfolios.account(portfolioId, ownerId).isEmpty()) {
            throw new BusinessException(
                    Kind.NOT_FOUND,
                    "PORTFOLIO_NOT_FOUND",
                    "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
        }
        List<ClosedPosition> closed = closedPositions.closedByTradingOf(portfolioId).stream()
                .limit(MAX_REVIEWED_POSITIONS)
                .toList();
        if (closed.isEmpty()) {
            return new PortfolioDebrief(List.of(), TradingHabits.of(List.of()));
        }
        Instant oldest = closed.getLast().openedAt();
        List<HistoryLine> lines = executionsSince(ownerId, portfolioId, oldest);
        List<Protection> covers = protections.findByPortfolio(portfolioId);
        List<PositionReview> reviews = closed.stream()
                .map(position -> reviewOf(position, lines, covers))
                .toList();
        return new PortfolioDebrief(reviews, TradingHabits.of(reviews));
    }

    private List<HistoryLine> executionsSince(UUID ownerId, UUID portfolioId, Instant oldest) {
        HistoryCriteria criteria = new HistoryCriteria(
                ownerId,
                Optional.of(portfolioId),
                Optional.of(oldest),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
        HistorySort oldestFirst = new HistorySort(HistorySortField.EXECUTED_AT, true);
        List<HistoryLine> lines = new ArrayList<>();
        int page = 0;
        HistoryPage read;
        do {
            read = history.search(criteria, oldestFirst, page, HISTORY_PAGE_SIZE);
            lines.addAll(read.lines());
            page++;
        } while (lines.size() < read.totalCount());
        return lines;
    }

    private static PositionReview reviewOf(ClosedPosition position, List<HistoryLine> lines, List<Protection> covers) {
        List<HistoryLine> own = lines.stream()
                .filter(line -> line.symbol().equals(position.symbol()))
                .filter(line -> !line.executedAt().isBefore(position.openedAt()))
                .filter(line -> !line.executedAt().isAfter(position.closedAt()))
                .toList();
        OrderSource exitSource =
                own.isEmpty() ? OrderSource.MANUAL : own.getLast().source();
        boolean hasStopLoss = covers.stream()
                .filter(cover -> cover.symbol().equals(position.symbol()))
                .anyMatch(cover -> cover.guardedLossesBetween(position.openedAt(), position.closedAt()));
        return new PositionReview(
                position.positionId(),
                position.symbol(),
                position.quantity(),
                position.entryPrice(),
                position.exitPrice(),
                position.currency(),
                position.referenceCurrency(),
                position.realizedPnl(),
                position.fees(),
                position.openedAt(),
                position.closedAt(),
                exitSource,
                own.size(),
                hasStopLoss);
    }
}
