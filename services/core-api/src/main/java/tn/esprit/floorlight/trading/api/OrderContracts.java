package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.trading.application.OrderPreview;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionLevels;
import tn.esprit.floorlight.trading.domain.ProtectionStatus;
import tn.esprit.floorlight.trading.domain.SimulatedFill;
import tn.esprit.floorlight.trading.domain.TimeInForce;
import tn.esprit.floorlight.trading.domain.WaitReason;

/**
 * Contrats de l'API des ordres (TRD-01, TRD-02). Quantités et prix en texte décimal, jamais en
 * nombre à virgule flottante (CLAUDE.md §9).
 */
final class OrderContracts {

    static final String QUANTITY_PATTERN = "^\\d{1,15}(\\.\\d{1,8})?$";
    static final String PRICE_PATTERN = "^\\d{1,14}(\\.\\d{1,10})?$";
    static final String QUANTITY_MESSAGE = "une quantité positive, 8 décimales au plus";
    /** Une part entre 0 et 1, 4 décimales au plus : « 0.05 » = 5 %. */
    static final String PERCENT_PATTERN = "^0(\\.\\d{1,4})?$";

    static final String PERCENT_MESSAGE = "une part entre 0 et 1, ex. 0.05 pour 5 %";
    static final String PRICE_MESSAGE = "un prix positif, 10 décimales au plus";

    private OrderContracts() {}

    record PlaceOrderRequest(
            @NotNull UUID portfolioId,

            @Schema(example = "AAPL") @NotBlank String symbol,

            @NotNull OrderSide side,

            @NotNull OrderType orderType,

            @Schema(example = "10") @NotNull @Pattern(regexp = QUANTITY_PATTERN, message = QUANTITY_MESSAGE)
            String quantity,

            @Schema(description = "Cours limite : ordre limite ou stop-limite", example = "250.00")
            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String limitPrice,

            @Schema(description = "Seuil de déclenchement : ordre stop ou stop-limite", example = "245.00")
            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String stopPrice,

            @Schema(description = "DAY : jusqu'à la clôture de la séance ; GTC : jusqu'à annulation") @NotNull
            TimeInForce timeInForce,

            @Schema(
                    description = "Protection d'un achat (RSK-03) : vendre si le cours descend à ce prix",
                    example = "240.00")
            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String stopLossPrice,

            @Schema(description = "Protection d'un achat : vendre si le cours monte à ce prix", example = "280.00")
            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String takeProfitPrice,

            @Schema(
                    description = "Stop suiveur : vendre si le cours recule de cette part depuis son plus haut",
                    example = "0.05")
            @Pattern(regexp = PERCENT_PATTERN, message = PERCENT_MESSAGE)
            String trailingPercent,

            @Schema(
                    description = "Pourquoi cet ordre, en une phrase (facultatif, EXT-76)",
                    example = "Acheter avant les résultats : objectif +5 % en un mois.")
            @Size(max = Order.MAX_NOTE_LENGTH, message = "Une raison tient en 280 caractères au plus.")
            String note) {

        /** Protection jointe à l'ordre, s'il en a une. */
        Optional<ProtectionLevels> protection() {
            ProtectionLevels levels =
                    new ProtectionLevels(decimal(stopLossPrice), decimal(takeProfitPrice), decimal(trailingPercent));
            return levels.isEmpty() ? Optional.empty() : Optional.of(levels);
        }

        OrderTicket ticket() {
            return new OrderTicket(
                    symbol.strip(),
                    side,
                    orderType,
                    new BigDecimal(quantity),
                    decimal(limitPrice),
                    decimal(stopPrice),
                    timeInForce);
        }
    }

    record ModifyOrderRequest(
            @Schema(description = "Nouvelle quantité totale de l'ordre", example = "20")
            @NotNull
            @Pattern(regexp = QUANTITY_PATTERN, message = QUANTITY_MESSAGE)
            String quantity,

            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String limitPrice,

            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String stopPrice,

            @Schema(description = "Version lue : refus (409) si l'ordre a changé depuis") @NotNull
            Long version) {}

    record OrderResponse(
            UUID id,
            UUID portfolioId,
            String symbol,
            OrderSide side,
            OrderType orderType,
            @Schema(example = "10") String quantity,
            @Schema(example = "10") String filledQuantity,
            @Schema(example = "0") String remainingQuantity,

            @Schema(
                    description = "Prix moyen des exécutions, devise de cotation",
                    types = {"string", "null"})
            String averageFillPrice,

            @Schema(types = {"string", "null"}) String limitPrice,

            @Schema(types = {"string", "null"}) String stopPrice,

            @Schema(description = "Seuil d'un ordre stop déjà franchi")
            boolean isStopTriggered,

            TimeInForce timeInForce,
            OrderStatus status,

            @Schema(
                    description = "Code de l'attente, du refus, de l'annulation ou de l'expiration",
                    types = {"string", "null"},
                    example = "MARKET_CLOSED")
            String statusReason,

            @Schema(
                    description = "Explication en français",
                    types = {"string", "null"})
            String statusDetail,

            OrderSource source,

            @Schema(
                    description = "Pourquoi cet ordre, écrit par son auteur (EXT-76)",
                    types = {"string", "null"})
            String note,

            @Schema(
                    description = "Fin d'un ordre « jour » : clôture de sa séance",
                    types = {"string", "null"},
                    format = "date-time")
            Instant expiresAt,

            Instant createdAt,
            Instant updatedAt,
            long version,

            @Schema(
                    description = "Mode du prix au passage (ADR-107 D2) : l'ordre ne s'exécute qu'avec un prix"
                            + " de ce mode (SIMULATED, HISTORICAL_REPLAY ou REAL_DELAYED) ; vide pour un ordre"
                            + " passé avant le 24/11/2026, qui attend un prix réel",
                    types = {"string", "null"},
                    example = "REAL_DELAYED")
            String priceMode) {

        static OrderResponse from(Order order) {
            return new OrderResponse(
                    order.id(),
                    order.portfolioId(),
                    order.symbol(),
                    order.side(),
                    order.type(),
                    plain(order.quantity()),
                    plain(order.filledQuantity()),
                    plain(order.remainingQuantity()),
                    order.averageFillPrice().map(OrderContracts::plain).orElse(null),
                    order.limitPrice().map(OrderContracts::plain).orElse(null),
                    order.stopPrice().map(OrderContracts::plain).orElse(null),
                    order.isStopTriggered(),
                    order.timeInForce(),
                    order.status(),
                    order.statusReason().orElse(null),
                    order.statusDetail().orElse(null),
                    order.source(),
                    order.note().orElse(null),
                    order.expiresAt().orElse(null),
                    order.createdAt(),
                    order.updatedAt(),
                    order.version(),
                    order.priceMode().map(PriceMode::name).orElse(null));
        }
    }

    record ExecutionResponse(
            UUID id,
            String quantity,
            String price,

            @Schema(description = "Devise de cotation des montants ci-dessous", example = "USD")
            String currency,

            @Schema(description = "Prix fois quantité") String notional,
            @Schema(description = "Frais de courtage") String commission,

            @Schema(description = "Coût de la demi-fourchette")
            String spreadCost,

            @Schema(description = "Coût de l'impact de la taille de l'ordre")
            String impactCost,

            @Schema(description = "Dernier prix donné au modèle d'exécution")
            String referencePrice,

            @Schema(example = "1.0.0") String modelVersion,
            int parametersVersion,
            Instant executedAt,

            @Schema(
                    description = "Nature du prix donné au modèle (ADR-107 D1) : SIMULATED, HISTORICAL_REPLAY,"
                            + " REAL_DELAYED ou COMPUTED_FROM_CURVE ; vide avant le 18/11/2026",
                    types = {"string", "null"})
            String priceSource,

            @Schema(
                    description = "Mode du prix (Simulé pour une action de la Bourse de Tunis, même en Réel différé) ;"
                            + " vide si la source n'est pas enregistrée",
                    types = {"string", "null"})
            String priceMode,

            @Schema(
                    description = "Instant de ce prix sur sa place ; vide avant le 24/11/2026",
                    types = {"string", "null"},
                    format = "date-time")
            Instant priceQuotedAt) {

        static ExecutionResponse from(Execution execution) {
            return new ExecutionResponse(
                    execution.id(),
                    plain(execution.quantity()),
                    plain(execution.price()),
                    execution.currency(),
                    plain(execution.notional()),
                    plain(execution.commission()),
                    plain(execution.spreadCost()),
                    plain(execution.impactCost()),
                    plain(execution.referencePrice()),
                    execution.modelVersion(),
                    execution.parametersVersion(),
                    execution.executedAt(),
                    execution.priceSource().orElse(null),
                    execution
                            .priceSource()
                            .flatMap(PriceMode::ofSource)
                            .map(PriceMode::name)
                            .orElse(null),
                    execution.priceQuotedAt().orElse(null));
        }
    }

    record OrderPreviewResponse(
            @Schema(
                    description = "Quantité qui s'exécuterait maintenant ; vide si l'ordre attendrait",
                    types = {"string", "null"})
            String quantity,

            @Schema(
                    description = "Prix estimé, devise de cotation",
                    types = {"string", "null"})
            String price,

            @Schema(
                    description = "Prix fois quantité, devise de cotation",
                    types = {"string", "null"})
            String notional,

            @Schema(
                    description = "Frais de courtage, devise de cotation",
                    types = {"string", "null"})
            String commission,

            @Schema(
                    description = "Coût de la demi-fourchette, devise de cotation",
                    types = {"string", "null"})
            String spreadCost,

            @Schema(
                    description = "Coût de l'impact de la taille, devise de cotation",
                    types = {"string", "null"})
            String impactCost,

            @Schema(
                    description = "Pourquoi l'ordre attendrait",
                    types = {"string", "null"})
            WaitReason waitReason,

            @Schema(description = "Clôture de la séance : fin d'un ordre « jour »")
            Instant sessionClosesAt,

            @Schema(example = "EUR") String referenceCurrency,

            @Schema(description = "Liquidités du portefeuille")
            String cash,

            @Schema(description = "1 unité de la devise de cotation = ce taux en devise du portefeuille")
            String exchangeRate,

            @Schema(description = "Paires utilisées, vide pour une même devise")
            String exchangePairs,

            @Schema(description = "SIMULATED, HISTORICAL_REPLAY ou REAL_DELAYED")
            String exchangeRateSource,

            @Schema(
                    description = "Montant converti",
                    types = {"string", "null"})
            String settlement,

            @Schema(
                    description = "Frais convertis",
                    types = {"string", "null"})
            String fee,

            @Schema(
                    description = "Liquidités après l'ordre s'il s'exécutait maintenant",
                    types = {"string", "null"})
            String cashAfter) {

        static OrderPreviewResponse from(OrderPreview preview) {
            Optional<SimulatedFill> fill = preview.outcome().fill();
            return new OrderPreviewResponse(
                    fill.map(found -> plain(found.quantity())).orElse(null),
                    fill.map(found -> plain(found.price())).orElse(null),
                    fill.map(found -> plain(found.notional())).orElse(null),
                    fill.map(found -> plain(found.commission())).orElse(null),
                    fill.map(found -> plain(found.spreadCost())).orElse(null),
                    fill.map(found -> plain(found.impactCost())).orElse(null),
                    preview.outcome().waitReason().orElse(null),
                    preview.outcome().sessionClosesAt(),
                    preview.referenceCurrency(),
                    preview.cash().toPlainString(),
                    plain(preview.rate().rate()),
                    String.join(" ", preview.rate().pairs()),
                    preview.rate().source(),
                    preview.settlement().map(BigDecimal::toPlainString).orElse(null),
                    preview.fee().map(BigDecimal::toPlainString).orElse(null),
                    preview.cashAfter().map(BigDecimal::toPlainString).orElse(null));
        }
    }

    /** Quantités et prix sans les zéros de la base (« 10 », « 250.07 ») ; montants convertis à part. */
    static String plain(BigDecimal value) {
        return value.stripTrailingZeros().toPlainString();
    }

    static BigDecimal decimal(String text) {
        return text == null || text.isBlank() ? null : new BigDecimal(text);
    }

    record ProtectPositionRequest(
            @NotNull UUID portfolioId,

            @Schema(example = "AAPL") @NotBlank String symbol,

            @Schema(description = "Vendre si le cours descend à ce prix", example = "240.00")
            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String stopLossPrice,

            @Schema(description = "Vendre si le cours monte à ce prix", example = "280.00")
            @Pattern(regexp = PRICE_PATTERN, message = PRICE_MESSAGE)
            String takeProfitPrice,

            @Schema(description = "Vendre si le cours recule de cette part depuis son plus haut", example = "0.05")
            @Pattern(regexp = PERCENT_PATTERN, message = PERCENT_MESSAGE)
            String trailingPercent) {

        ProtectionLevels levels() {
            return new ProtectionLevels(decimal(stopLossPrice), decimal(takeProfitPrice), decimal(trailingPercent));
        }
    }

    record ProtectionResponse(
            UUID id,
            UUID portfolioId,
            String symbol,
            @Schema(types = {"string", "null"}) String stopLossPrice,
            @Schema(types = {"string", "null"}) String takeProfitPrice,

            @Schema(
                    description = "0.05 = 5 % sous le plus haut",
                    types = {"string", "null"})
            String trailingPercent,

            @Schema(
                    description = "Plus haut vu depuis la pose du stop suiveur",
                    types = {"string", "null"})
            String trailingPeak,

            @Schema(
                    description = "Seuil actuel du stop suiveur : plus haut × (1 − part)",
                    types = {"string", "null"})
            String trailingStopPrice,

            @Schema(
                    description =
                            "WAITING_FOR_POSITION : attend l'exécution de l'ordre d'achat ; ACTIVE ; TRIGGERED ; CANCELLED")
            ProtectionStatus status,

            @Schema(types = {"string", "null"}) OrderSource triggeredBy,

            @Schema(
                    types = {"string", "null"},
                    format = "uuid")
            UUID closingOrderId,

            @Schema(types = {"string", "null"}) String statusDetail,
            Instant updatedAt,
            long version,

            @Schema(
                    description = "Mode du prix à la pose (ADR-107 D2) : la protection n'est jugée qu'avec un"
                            + " prix de ce mode ; vide pour une protection posée avant le 24/11/2026, jugée"
                            + " seulement sur un prix réel",
                    types = {"string", "null"},
                    example = "REAL_DELAYED")
            String priceMode) {

        static ProtectionResponse from(Protection protection) {
            ProtectionLevels levels = protection.levels();
            return new ProtectionResponse(
                    protection.id(),
                    protection.portfolioId(),
                    protection.symbol(),
                    nullablePlain(levels.stopLossPrice()),
                    nullablePlain(levels.takeProfitPrice()),
                    nullablePlain(levels.trailingPercent()),
                    protection.trailingPeak().map(OrderContracts::plain).orElse(null),
                    protection.trailingStopPrice().map(OrderContracts::plain).orElse(null),
                    protection.status(),
                    protection.triggeredBy().orElse(null),
                    protection.closingOrderId().orElse(null),
                    protection.statusDetail().orElse(null),
                    protection.updatedAt(),
                    protection.version(),
                    protection.priceMode().map(PriceMode::name).orElse(null));
        }

        private static String nullablePlain(BigDecimal value) {
            return value == null ? null : plain(value);
        }
    }
}
