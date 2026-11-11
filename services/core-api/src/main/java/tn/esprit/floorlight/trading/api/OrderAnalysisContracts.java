package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.trading.api.OrderContracts.OrderResponse;
import tn.esprit.floorlight.trading.application.OrderAnalysis;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.OrderResult;
import tn.esprit.floorlight.trading.domain.OrderSide;

/** Contrats de l'analyse d'un ordre (EXT-76) : montants en texte décimal, en devise de cotation. */
final class OrderAnalysisContracts {

    private OrderAnalysisContracts() {}

    private static String text(Optional<BigDecimal> value) {
        return value.map(OrderContracts::plain).orElse(null);
    }

    record OrderResultResponse(
            @Schema(description = "REALIZED (vente), LATENT (achat, au dernier prix) ou NONE (rien d'exécuté)")
            OrderResult.Kind kind,

            String quantity,

            @Schema(description = "Prix moyen d'entrée : celui de la position au moment de la vente, ou de l'achat")
            String entryPrice,

            @Schema(
                    description = "Prix moyen de sortie (vente) ou dernier prix (achat)",
                    types = {"string", "null"})
            String exitPrice,

            @Schema(
                    description = "(sortie − entrée) × quantité, avant frais",
                    types = {"string", "null"})
            String grossAmount,

            @Schema(description = "Frais de courtage de l'ordre")
            String fees,

            @Schema(
                    description = "Résultat brut moins les frais",
                    types = {"string", "null"})
            String netAmount,

            @Schema(
                    description = "Résultat brut rapporté au coût d'entrée",
                    types = {"string", "null"})
            String ratio) {

        static OrderResultResponse from(OrderResult result) {
            return new OrderResultResponse(
                    result.kind(),
                    OrderContracts.plain(result.quantity()),
                    OrderContracts.plain(result.entryPrice()),
                    text(result.exitPrice()),
                    text(result.grossAmount()),
                    OrderContracts.plain(result.fees()),
                    text(result.netAmount()),
                    text(result.ratio()));
        }
    }

    record PositionTradeResponse(
            UUID executionId, UUID orderId, OrderSide side, String quantity, String price, Instant executedAt) {

        static PositionTradeResponse from(Execution execution) {
            return new PositionTradeResponse(
                    execution.id(),
                    execution.orderId(),
                    execution.side(),
                    OrderContracts.plain(execution.quantity()),
                    OrderContracts.plain(execution.price()),
                    execution.executedAt());
        }
    }

    record OrderAnalysisResponse(
            OrderResponse order,

            @Schema(
                    description = "Pourquoi cet ordre",
                    types = {"string", "null"})
            String reason,

            @Schema(description = "Vrai si l'auteur l'a écrite ; faux si elle vient de la règle qui a passé l'ordre")
            boolean isReasonWritten,

            @Schema(
                    description = "Devise des prix et des montants",
                    types = {"string", "null"},
                    example = "USD")
            String currency,

            OrderResultResponse result,

            @Schema(description = "Entrées et sorties de la position depuis la dernière réinitialisation")
            List<PositionTradeResponse> trades,

            @Schema(types = {"string", "null"}) String lastPrice) {

        static OrderAnalysisResponse from(OrderAnalysis analysis) {
            return new OrderAnalysisResponse(
                    OrderResponse.from(analysis.order()),
                    analysis.reason().orElse(null),
                    analysis.isReasonWritten(),
                    analysis.positionExecutions().stream()
                            .findFirst()
                            .map(Execution::currency)
                            .orElse(null),
                    OrderResultResponse.from(analysis.result()),
                    analysis.positionExecutions().stream()
                            .map(PositionTradeResponse::from)
                            .toList(),
                    text(analysis.lastPrice()));
        }
    }
}
