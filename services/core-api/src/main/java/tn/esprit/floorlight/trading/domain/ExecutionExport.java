package tn.esprit.floorlight.trading.domain;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;

/** L'historique détaillé pour l'export (EXT-147) : chaque exécution avec tout ce que son ordre savait. */
public interface ExecutionExport {

    List<ExportLine> lines(HistoryCriteria criteria, HistorySort sort, int limit);

    long count(HistoryCriteria criteria);

    /**
     * Une exécution et son ordre ; montants et prix dans la devise de l'instrument.
     *
     * @param priceSource nature du prix donné au modèle ; vide avant le 17/11/2026 (non enregistrée)
     * @param riskLight feu au passage de l'ordre ; vide pour une protection ou avant le 17/11/2026
     */
    record ExportLine(
            UUID executionId,
            UUID orderId,
            UUID portfolioId,
            Instant executedAt,
            String symbol,
            OrderSide side,
            OrderType orderType,
            TimeInForce timeInForce,
            OrderSource source,
            BigDecimal quantity,
            Optional<BigDecimal> limitPrice,
            Optional<BigDecimal> stopPrice,
            BigDecimal price,
            BigDecimal referencePrice,
            Optional<String> priceSource,
            String currency,
            BigDecimal notional,
            BigDecimal commission,
            BigDecimal spreadCost,
            BigDecimal impactCost,
            Optional<String> riskLight,
            Optional<String> note) {}
}
