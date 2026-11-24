package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import tn.esprit.floorlight.market.PriceMode;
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
            String commission,

            @Schema(
                    description = "Nature du prix donné au modèle d'exécution (ADR-107 D1) : SIMULATED,"
                            + " HISTORICAL_REPLAY, REAL_DELAYED ou COMPUTED_FROM_CURVE ; vide si elle n'a pas"
                            + " été enregistrée (exécutions d'avant le 18/11/2026)",
                    types = {"string", "null"},
                    example = "REAL_DELAYED")
            String priceSource,

            @Schema(
                    description = "Mode du prix : SIMULATED, HISTORICAL_REPLAY ou REAL_DELAYED (un prix calculé sur"
                            + " la courbe officielle est du Réel différé ; une action de la Bourse de Tunis, sans"
                            + " source réelle, reste Simulé en Réel différé) ; vide si la source n'a pas été"
                            + " enregistrée",
                    types = {"string", "null"},
                    example = "REAL_DELAYED")
            String priceMode,

            @Schema(
                    description = "Instant de ce prix sur sa place ; vide avant le 24/11/2026",
                    types = {"string", "null"},
                    format = "date-time")
            Instant priceQuotedAt,

            @Schema(description = "Le cours donné au modèle, avant fourchette et impact", example = "182.20")
            String referencePrice,

            @Schema(description = "Coût de la demi-fourchette, en devise de cotation", example = "0.90")
            String spreadCost,

            @Schema(description = "Coût de l'impact sur le marché, en devise de cotation", example = "0.12")
            String impactCost) {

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
                    line.commission().stripTrailingZeros().toPlainString(),
                    line.priceSource().orElse(null),
                    line.priceSource()
                            .flatMap(PriceMode::ofSource)
                            .map(PriceMode::name)
                            .orElse(null),
                    line.priceQuotedAt().orElse(null),
                    line.referencePrice().stripTrailingZeros().toPlainString(),
                    line.spreadCost().stripTrailingZeros().toPlainString(),
                    line.impactCost().stripTrailingZeros().toPlainString());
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
