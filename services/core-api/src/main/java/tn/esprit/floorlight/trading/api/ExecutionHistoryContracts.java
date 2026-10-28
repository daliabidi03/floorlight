package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryLine;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryPage;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderType;

/** Contrat de l'historique des transactions (TRD-05). Montants en texte décimal, devise de cotation. */
final class ExecutionHistoryContracts {

    private ExecutionHistoryContracts() {}

    record ExecutionHistoryItemResponse(
            UUID executionId,
            UUID orderId,
            UUID portfolioId,
            Instant executedAt,
            @Schema(example = "AAPL") String symbol,
            OrderSide side,
            OrderType orderType,

            @Schema(description = "MANUAL : passé par l'utilisateur ; sinon, la protection qui l'a déclenché")
            OrderSource source,

            @Schema(example = "10") String quantity,

            @Schema(description = "Prix d'exécution, en devise de cotation", example = "182.35")
            String price,

            @Schema(example = "USD") String currency,

            @Schema(description = "Quantité × prix, en devise de cotation", example = "1823.50")
            String notional,

            @Schema(description = "Frais de courtage, en devise de cotation", example = "1.82")
            String commission) {

        static ExecutionHistoryItemResponse from(HistoryLine line) {
            return new ExecutionHistoryItemResponse(
                    line.executionId(),
                    line.orderId(),
                    line.portfolioId(),
                    line.executedAt(),
                    line.symbol(),
                    line.side(),
                    line.orderType(),
                    line.source(),
                    line.quantity().stripTrailingZeros().toPlainString(),
                    line.price().stripTrailingZeros().toPlainString(),
                    line.currency(),
                    line.notional().stripTrailingZeros().toPlainString(),
                    line.commission().stripTrailingZeros().toPlainString());
        }
    }

    record ExecutionHistoryPageResponse(
            List<ExecutionHistoryItemResponse> items,
            int page,
            int size,

            @Schema(description = "Nombre de transactions qui correspondent aux filtres")
            long totalCount) {

        static ExecutionHistoryPageResponse from(HistoryPage result, int page, int size) {
            return new ExecutionHistoryPageResponse(
                    result.lines().stream()
                            .map(ExecutionHistoryItemResponse::from)
                            .toList(),
                    page,
                    size,
                    result.totalCount());
        }
    }
}
