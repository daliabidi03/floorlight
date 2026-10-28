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
import tn.esprit.floorlight.risk.api.PostTradeReviewContracts.RiskSnapshotsResponse;
import tn.esprit.floorlight.risk.application.PostTradeReviewService;

@RestController
@RequestMapping("/api/v1/portfolios")
@Tag(name = "Risque")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class RiskSnapshotController {

    private final PostTradeReviewService reviews;

    public RiskSnapshotController(PostTradeReviewService reviews) {
        this.reviews = reviews;
    }

    @GetMapping("/{portfolioId}/risk-snapshots")
    @Operation(
            operationId = "listRiskSnapshots",
            summary = "Effet des dernières exécutions sur le risque : indicateurs juste avant et juste après (RSK-04)")
    public RiskSnapshotsResponse listRiskSnapshots(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return RiskSnapshotsResponse.from(reviews.recent(UUID.fromString(jwt.getSubject()), portfolioId));
    }
}
