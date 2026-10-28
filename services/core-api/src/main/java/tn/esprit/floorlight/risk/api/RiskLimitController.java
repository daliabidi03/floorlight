package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.risk.api.RiskLimitContracts.ReplaceRiskLimitsRequest;
import tn.esprit.floorlight.risk.api.RiskLimitContracts.RiskLimitRequest;
import tn.esprit.floorlight.risk.api.RiskLimitContracts.RiskLimitsResponse;
import tn.esprit.floorlight.risk.application.RiskLimitService;

@RestController
@RequestMapping("/api/v1/portfolios")
@Tag(name = "Risque")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class RiskLimitController {

    private final RiskLimitService limits;

    public RiskLimitController(RiskLimitService limits) {
        this.limits = limits;
    }

    @GetMapping("/{portfolioId}/risk-limits")
    @Operation(
            operationId = "getRiskLimits",
            summary = "Limites de risque du portefeuille, celles de la plateforme comprises (RSK-03)")
    public RiskLimitsResponse getRiskLimits(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return RiskLimitsResponse.from(limits.limitsOf(UUID.fromString(jwt.getSubject()), portfolioId));
    }

    @PutMapping("/{portfolioId}/risk-limits")
    @Operation(
            operationId = "replaceRiskLimits",
            summary = "Remplacer les limites de risque du portefeuille ; un type sans règle générale reprend celle"
                    + " de la plateforme")
    public RiskLimitsResponse replaceRiskLimits(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID portfolioId,
            @Valid @RequestBody ReplaceRiskLimitsRequest request) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return RiskLimitsResponse.from(limits.replace(
                UUID.fromString(jwt.getSubject()),
                roles == null ? Set.of() : Set.copyOf(roles),
                portfolioId,
                request.rules().stream().map(RiskLimitRequest::rule).toList()));
    }
}
