package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.trading.application.RebalanceService;
import tn.esprit.floorlight.trading.application.RebalanceService.RebalanceResult;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.RebalancePlanner.PlannedOrder;

/** Voir puis appliquer un rééquilibrage (IA-PRD-02) : la vérification avant, le clic après. */
@RestController
@RequestMapping("/api/v1/portfolios/{portfolioId}")
@Tag(name = "Ordres")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('order:place')")
public class RebalanceController {

    private final RebalanceService rebalances;

    public RebalanceController(RebalanceService rebalances) {
        this.rebalances = rebalances;
    }

    record TargetWeight(
            @NotBlank @Size(max = 20) String symbol,
            @NotNull @DecimalMin("0") @DecimalMax("1") BigDecimal weight) {}

    record RebalanceRequest(@NotEmpty @Size(max = 100) List<@Valid TargetWeight> targets) {

        Map<String, BigDecimal> targetBySymbol() {
            return targets.stream()
                    .collect(Collectors.toMap(TargetWeight::symbol, TargetWeight::weight, (first, second) -> first));
        }
    }

    record PlannedOrderResponse(String symbol, OrderSide side, BigDecimal quantity) {

        static PlannedOrderResponse from(PlannedOrder order) {
            return new PlannedOrderResponse(order.symbol(), order.side(), order.quantity());
        }
    }

    record RebalancePreviewResponse(List<PlannedOrderResponse> orders) {}

    record RebalanceResultResponse(
            String symbol,
            OrderSide side,
            BigDecimal quantity,

            @Schema(nullable = true, description = "Vide si l'ordre a été refusé")
            OrderStatus status,

            @Schema(nullable = true, description = "La raison du refus, vide sinon")
            String problem) {

        static RebalanceResultResponse from(RebalanceResult result) {
            PlannedOrder order = result.order();
            return new RebalanceResultResponse(
                    order.symbol(),
                    order.side(),
                    order.quantity(),
                    result.placed().map(Order::status).orElse(null),
                    result.problem().orElse(null));
        }
    }

    record RebalanceResponse(List<RebalanceResultResponse> results) {}

    @PostMapping("/rebalance-previews")
    @Operation(operationId = "previewRebalance", summary = "Les ordres d'un rééquilibrage, aux cours du moment")
    public RebalancePreviewResponse previewRebalance(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID portfolioId,
            @Valid @RequestBody RebalanceRequest request) {
        return new RebalancePreviewResponse(
                rebalances.preview(OrderController.ownerOf(jwt), portfolioId, request.targetBySymbol()).stream()
                        .map(PlannedOrderResponse::from)
                        .toList());
    }

    @PostMapping("/rebalances")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(
            operationId = "applyRebalance",
            summary = "Passer les ordres d'un rééquilibrage ; même clé d'envoi = mêmes ordres")
    public RebalanceResponse applyRebalance(
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = "Clé d'envoi unique (UUID), générée par l'interface")
                    @RequestHeader(OrderController.IDEMPOTENCY_HEADER)
                    UUID idempotencyKey,
            @PathVariable UUID portfolioId,
            @Valid @RequestBody RebalanceRequest request) {
        return new RebalanceResponse(
                rebalances
                        .apply(OrderController.ownerOf(jwt), portfolioId, request.targetBySymbol(), idempotencyKey)
                        .stream()
                        .map(RebalanceResultResponse::from)
                        .toList());
    }
}
