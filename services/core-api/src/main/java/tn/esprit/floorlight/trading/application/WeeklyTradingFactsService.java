package tn.esprit.floorlight.trading.application;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.trading.WeeklyTradingFacts;
import tn.esprit.floorlight.trading.domain.ExecutionHistory;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryLine;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryPage;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;
import tn.esprit.floorlight.trading.domain.HistorySortField;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;

/** Les exécutions d'une semaine, relues dans l'historique des transactions (TRD-05). */
@Service
@Transactional(readOnly = true)
class WeeklyTradingFactsService implements WeeklyTradingFacts {

    private static final int PAGE_SIZE = 200;

    private final ExecutionHistory history;

    WeeklyTradingFactsService(ExecutionHistory history) {
        this.history = history;
    }

    @Override
    public List<ExecutedLine> executionsBetween(UUID ownerId, UUID portfolioId, Instant start, Instant end) {
        HistoryCriteria criteria = new HistoryCriteria(
                ownerId,
                Optional.of(portfolioId),
                Optional.of(start),
                Optional.of(end),
                Optional.empty(),
                Optional.empty(),
                Optional.empty());
        HistorySort oldestFirst = new HistorySort(HistorySortField.EXECUTED_AT, true);
        List<ExecutedLine> lines = new ArrayList<>();
        int page = 0;
        HistoryPage read;
        do {
            read = history.search(criteria, oldestFirst, page, PAGE_SIZE);
            read.lines().stream().map(WeeklyTradingFactsService::lineOf).forEach(lines::add);
            page++;
        } while (lines.size() < read.totalCount());
        return lines;
    }

    private static ExecutedLine lineOf(HistoryLine line) {
        return new ExecutedLine(
                line.executedAt(),
                line.symbol(),
                line.side() == OrderSide.BUY,
                line.quantity(),
                line.price(),
                line.currency(),
                line.source() != OrderSource.MANUAL);
    }
}
