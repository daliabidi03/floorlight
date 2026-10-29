package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.risk.api.RiskPreviewContracts.RiskPreviewRequest;
import tn.esprit.floorlight.risk.api.RiskPreviewContracts.RiskPreviewResponse;
import tn.esprit.floorlight.risk.application.RiskPreviewService;

/**
 * Démonstration publique de la page d'accueil (ADR-015 D3) : sans compte, sans portefeuille, sans
 * donnée de personne ; le feu de risque d'une action de démonstration, calculé par le code du feu de
 * l'application.
 */
@RestController
@Tag(name = "Démonstrations publiques")
public class RiskPreviewController {

    private final RiskPreviewService previews;

    public RiskPreviewController(RiskPreviewService previews) {
        this.previews = previews;
    }

    @PostMapping("/api/v1/public/risk-preview")
    @Operation(
            operationId = "previewRisk",
            summary =
                    "Feu de risque et VaR 95 % à 1 jour d'une position imaginaire (portefeuille virtuel de 100 000 USD)")
    public RiskPreviewResponse previewRisk(@Valid @RequestBody RiskPreviewRequest request) {
        return RiskPreviewResponse.from(
                previews.preview(request.quantity(), request.price(), request.annualVolatility()));
    }
}
