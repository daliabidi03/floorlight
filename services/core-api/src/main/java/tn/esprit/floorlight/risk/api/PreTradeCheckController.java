package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.util.Optional;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.risk.PlannedTrade;
import tn.esprit.floorlight.risk.api.PreTradeContracts.PreTradeCheckRequest;
import tn.esprit.floorlight.risk.api.PreTradeContracts.PreTradeCheckResponse;
import tn.esprit.floorlight.risk.api.PreTradeContracts.TradeSide;
import tn.esprit.floorlight.risk.application.PreTradeCheckService;

@RestController
@RequestMapping("/api/v1/pre-trade-checks")
@Tag(name = "Risque")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('order:place')")
public class PreTradeCheckController {

    private final PreTradeCheckService checks;

    public PreTradeCheckController(PreTradeCheckService checks) {
        this.checks = checks;
    }

    @PostMapping
    @Operation(
            operationId = "checkPreTradeRisk",
            summary = "Feu de risque d'un ordre envisagé : score 0-100, limites avant et après, 3 raisons (RSK-01)")
    public PreTradeCheckResponse checkPreTradeRisk(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PreTradeCheckRequest request) {
        Optional<BigDecimal> price = Optional.ofNullable(request.limitPrice())
                .or(() -> Optional.ofNullable(request.stopPrice()))
                .map(BigDecimal::new);
        PlannedTrade trade = new PlannedTrade(
                request.symbol(), request.side() == TradeSide.BUY, new BigDecimal(request.quantity()), price);
        return PreTradeCheckResponse.from(
                checks.assess(UUID.fromString(jwt.getSubject()), request.portfolioId(), trade));
    }
}
