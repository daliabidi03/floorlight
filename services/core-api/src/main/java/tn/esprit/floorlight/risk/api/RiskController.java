package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.risk.api.RiskContracts.PortfolioRiskResponse;
import tn.esprit.floorlight.risk.api.RiskLightContracts.PortfolioRiskLightResponse;
import tn.esprit.floorlight.risk.application.PortfolioRiskLightService;
import tn.esprit.floorlight.risk.application.PortfolioRiskService;

@RestController
@RequestMapping("/api/v1/portfolios")
@Tag(name = "Risque")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class RiskController {

    private final PortfolioRiskService risks;
    private final PortfolioRiskLightService lights;

    public RiskController(PortfolioRiskService risks, PortfolioRiskLightService lights) {
        this.risks = risks;
        this.lights = lights;
    }

    @GetMapping("/{portfolioId}/risk")
    @Operation(
            operationId = "getPortfolioRisk",
            summary = "Indicateurs de risque du portefeuille : volatilité, VaR, ES, bêta, Sharpe, Sortino, "
                    + "drawdown, exposition, concentration, corrélations, duration (RSK-02)")
    public PortfolioRiskResponse getPortfolioRisk(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return PortfolioRiskResponse.from(risks.riskOf(UUID.fromString(jwt.getSubject()), portfolioId));
    }

    @GetMapping("/{portfolioId}/risk-light")
    @Operation(
            operationId = "getPortfolioRiskLight",
            summary = "Feu de risque du portefeuille tel qu'il est : chaque limite mesurée sur la composition du"
                    + " moment, score de 0 à 100, trois raisons (RSK-01)")
    public PortfolioRiskLightResponse getPortfolioRiskLight(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return PortfolioRiskLightResponse.from(lights.lightOf(UUID.fromString(jwt.getSubject()), portfolioId));
    }
}
