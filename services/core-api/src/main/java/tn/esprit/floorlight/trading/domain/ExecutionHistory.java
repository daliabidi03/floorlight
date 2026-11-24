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

    /**
     * Une exécution et ce que l'on sait de son ordre ; montants dans la devise de cotation.
     *
     * @param priceSource la nature du prix donné au modèle (ADR-107 D1) ; vide avant le 18/11/2026
     * @param priceQuotedAt l'instant de ce prix sur sa place ; vide avant EXT-240
     * @param referencePrice ce prix (le cours, avant fourchette et impact)
     */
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
            BigDecimal commission,
            Optional<String> priceSource,
            Optional<Instant> priceQuotedAt,
            BigDecimal referencePrice,
            BigDecimal spreadCost,
            BigDecimal impactCost) {}

    record HistoryPage(List<HistoryLine> lines, long totalCount) {

        public HistoryPage {
            lines = List.copyOf(lines);
        }
    }
}
