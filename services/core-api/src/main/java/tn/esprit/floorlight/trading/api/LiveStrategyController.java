package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.trading.api.LiveStrategyContracts.LiveDecisionResponse;
import tn.esprit.floorlight.trading.api.LiveStrategyContracts.LiveGapResponse;
import tn.esprit.floorlight.trading.api.LiveStrategyContracts.LiveStrategyDetailResponse;
import tn.esprit.floorlight.trading.api.LiveStrategyContracts.LiveStrategyResponse;
import tn.esprit.floorlight.trading.api.LiveStrategyContracts.StartLiveStrategyRequest;
import tn.esprit.floorlight.trading.application.LiveStrategyService;
import tn.esprit.floorlight.trading.application.LiveStrategyService.LiveView;
import tn.esprit.floorlight.trading.application.OrderOwner;
import tn.esprit.floorlight.trading.domain.LiveStrategy;

/** Les stratégies en direct de l'utilisateur connecté (EXT-16). */
@RestController
@RequestMapping("/api/v1/live-strategies")
@Tag(name = "Ordres")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class LiveStrategyController {

    private final LiveStrategyService strategies;

    public LiveStrategyController(LiveStrategyService strategies) {
        this.strategies = strategies;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(operationId = "startLiveStrategy", summary = "Brancher une stratégie d'un backtest sur un portefeuille")
    public LiveStrategyResponse startLiveStrategy(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody StartLiveStrategyRequest body) {
        OrderOwner owner = OrderController.ownerOf(jwt);
        LiveStrategy started = strategies.start(
                owner, body.backtestId(), body.strategyKey(), body.portfolioId(), body.allocatedCapital());
        return LiveStrategyResponse.from(strategies.strategy(owner.id(), started.id()));
    }

    @GetMapping
    @Operation(
            operationId = "listLiveStrategies",
            summary = "Mes stratégies en direct, de la plus récente à la plus ancienne")
    public List<LiveStrategyResponse> listLiveStrategies(@AuthenticationPrincipal Jwt jwt) {
        return strategies.strategiesOf(OrderController.ownerOf(jwt).id()).stream()
                .map(LiveStrategyResponse::from)
                .toList();
    }

    @GetMapping("/{strategyId}")
    @Operation(
            operationId = "getLiveStrategy",
            summary = "Une stratégie en direct : ses décisions expliquées et son écart au backtest")
    public LiveStrategyDetailResponse getLiveStrategy(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID strategyId) {
        LiveView view = strategies.strategy(OrderController.ownerOf(jwt).id(), strategyId);
        return new LiveStrategyDetailResponse(
                LiveStrategyResponse.from(view),
                view.decisions().stream().map(LiveDecisionResponse::from).toList(),
                strategies.gapOf(view).map(LiveGapResponse::from).orElse(null));
    }

    @PostMapping("/{strategyId}/stop")
    @Operation(operationId = "stopLiveStrategy", summary = "Arrêter une stratégie : sa position reste au portefeuille")
    public void stopLiveStrategy(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID strategyId) {
        strategies.stop(OrderController.ownerOf(jwt), strategyId);
    }
}
