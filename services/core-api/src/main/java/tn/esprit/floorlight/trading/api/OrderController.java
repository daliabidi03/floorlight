package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.trading.api.OrderAnalysisContracts.OrderAnalysisResponse;
import tn.esprit.floorlight.trading.api.OrderContracts.ExecutionResponse;
import tn.esprit.floorlight.trading.api.OrderContracts.ModifyOrderRequest;
import tn.esprit.floorlight.trading.api.OrderContracts.OrderPreviewResponse;
import tn.esprit.floorlight.trading.api.OrderContracts.OrderResponse;
import tn.esprit.floorlight.trading.api.OrderContracts.PlaceOrderRequest;
import tn.esprit.floorlight.trading.application.OrderAnalysisService;
import tn.esprit.floorlight.trading.application.OrderChange;
import tn.esprit.floorlight.trading.application.OrderOwner;
import tn.esprit.floorlight.trading.application.OrderService;

/**
 * Ordres de l'utilisateur connecté (TRD-01 à TRD-03) : passer, estimer, suivre, modifier, annuler.
 * Chaque route agit sur les portefeuilles du compte désigné par le jeton d'accès.
 */
@RestController
@RequestMapping("/api/v1/orders")
@Tag(name = "Ordres")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('order:place')")
public class OrderController {

    static final String IDEMPOTENCY_HEADER = "Idempotency-Key";

    private final OrderService orders;
    private final OrderAnalysisService analyses;

    public OrderController(OrderService orders, OrderAnalysisService analyses) {
        this.orders = orders;
        this.analyses = analyses;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "placeOrder", summary = "Passer un ordre ; même clé d'envoi = même ordre (aucun doublon)")
    public OrderResponse placeOrder(
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = "Clé d'envoi unique (UUID), générée par l'interface pour chaque ordre")
                    @RequestHeader(IDEMPOTENCY_HEADER)
                    UUID idempotencyKey,
            @Valid @RequestBody PlaceOrderRequest request) {
        return OrderResponse.from(orders.place(
                ownerOf(jwt),
                request.portfolioId(),
                request.ticket(),
                idempotencyKey,
                request.protection(),
                Optional.ofNullable(request.note())));
    }

    @PostMapping("/preview")
    @Operation(
            operationId = "previewOrder",
            summary = "Estimer un ordre au prix du moment : prix, frais, montant converti (rien n'est enregistré)")
    public OrderPreviewResponse previewOrder(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PlaceOrderRequest request) {
        return OrderPreviewResponse.from(orders.preview(ownerOf(jwt), request.portfolioId(), request.ticket()));
    }

    @GetMapping
    @Operation(operationId = "listOrders", summary = "Ordres d'un portefeuille, du plus récent au plus ancien")
    public List<OrderResponse> listOrders(@AuthenticationPrincipal Jwt jwt, @RequestParam UUID portfolioId) {
        return orders.list(ownerOf(jwt), portfolioId).stream()
                .map(OrderResponse::from)
                .toList();
    }

    @GetMapping("/{orderId}")
    @Operation(operationId = "getOrder", summary = "Un ordre")
    public OrderResponse getOrder(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return OrderResponse.from(orders.get(ownerOf(jwt), orderId));
    }

    @GetMapping("/{orderId}/analysis")
    @Operation(
            operationId = "getOrderAnalysis",
            summary = "Comprendre un ordre : sa raison, son résultat et les entrées et sorties de sa position")
    public OrderAnalysisResponse getOrderAnalysis(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return OrderAnalysisResponse.from(analyses.analyse(ownerOf(jwt), orderId));
    }

    @GetMapping("/{orderId}/executions")
    @Operation(operationId = "listOrderExecutions", summary = "Exécutions d'un ordre : prix, quantité, frais, coûts")
    public List<ExecutionResponse> listOrderExecutions(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return orders.executionsOf(ownerOf(jwt), orderId).stream()
                .map(ExecutionResponse::from)
                .toList();
    }

    @PatchMapping("/{orderId}")
    @Operation(operationId = "modifyOrder", summary = "Modifier la quantité ou les cours d'un ordre en attente")
    public OrderResponse modifyOrder(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID orderId,
            @Valid @RequestBody ModifyOrderRequest request) {
        OrderChange change = new OrderChange(
                new BigDecimal(request.quantity()),
                OrderContracts.decimal(request.limitPrice()),
                OrderContracts.decimal(request.stopPrice()),
                request.version());
        return OrderResponse.from(orders.modify(ownerOf(jwt), orderId, change));
    }

    @PostMapping("/{orderId}/cancel")
    @Operation(operationId = "cancelOrder", summary = "Annuler ce qui reste d'un ordre en attente")
    public OrderResponse cancelOrder(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID orderId) {
        return OrderResponse.from(orders.cancel(ownerOf(jwt), orderId));
    }

    static OrderOwner ownerOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return new OrderOwner(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
    }
}
