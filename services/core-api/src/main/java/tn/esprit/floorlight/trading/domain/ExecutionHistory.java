package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Historique des transactions d'un utilisateur : ses exécutions, filtrées, triées, par pages (TRD-05). */
public interface ExecutionHistory {

    HistoryPage search(HistoryCriteria criteria, HistorySort sort, int page, int size);

    /**
     * Filtres ; chacun est facultatif, sauf le propriétaire.
     *
     * @param from inclus
     * @param to exclu
     */
    record HistoryCriteria(
            UUID ownerId,
            Optional<UUID> portfolioId,
            Optional<Instant> from,
            Optional<Instant> to,
            Optional<String> symbol,
            Optional<OrderSide> side,
            Optional<OrderType> orderType) {}

    record HistorySort(HistorySortField field, boolean isAscending) {}

    /** Une exécution et ce que l'on sait de son ordre ; montants dans la devise de cotation. */
    record HistoryLine(
            UUID executionId,
            UUID orderId,
            UUID portfolioId,
            Instant executedAt,
            String symbol,
            OrderSide side,
            OrderType orderType,
            OrderSource source,
            BigDecimal quantity,
            BigDecimal price,
            String currency,
            BigDecimal notional,
            BigDecimal commission) {}

    record HistoryPage(List<HistoryLine> lines, long totalCount) {

        public HistoryPage {
            lines = List.copyOf(lines);
        }
    }
}
