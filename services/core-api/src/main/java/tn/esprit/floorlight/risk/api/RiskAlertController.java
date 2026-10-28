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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.risk.api.RiskAlertContracts.RiskAlertResponse;
import tn.esprit.floorlight.risk.api.RiskAlertContracts.RiskAlertsResponse;
import tn.esprit.floorlight.risk.application.RiskAlertService;

@RestController
@RequestMapping("/api/v1/portfolios")
@Tag(name = "Risque")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class RiskAlertController {

    private final RiskAlertService alerts;

    public RiskAlertController(RiskAlertService alerts) {
        this.alerts = alerts;
    }

    @GetMapping("/{portfolioId}/risk-alerts")
    @Operation(
            operationId = "listRiskAlerts",
            summary = "Alertes de risque : limites dépassées après un ordre ou par l'évolution des cours (RSK-04)")
    public RiskAlertsResponse listRiskAlerts(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return RiskAlertsResponse.from(alerts.alertsOf(UUID.fromString(jwt.getSubject()), portfolioId));
    }

    @PostMapping("/{portfolioId}/risk-alerts/{alertId}/acknowledgement")
    @Operation(
            operationId = "acknowledgeRiskAlert",
            summary = "Marquer une alerte comme lue ; elle reste ouverte tant que la limite est dépassée")
    public RiskAlertResponse acknowledgeRiskAlert(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId, @PathVariable UUID alertId) {
        return RiskAlertResponse.from(alerts.acknowledge(UUID.fromString(jwt.getSubject()), portfolioId, alertId));
    }
}
