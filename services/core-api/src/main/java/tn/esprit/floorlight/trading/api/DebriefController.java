package tn.esprit.floorlight.trading.api;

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
import tn.esprit.floorlight.trading.api.DebriefContracts.PortfolioDebriefResponse;
import tn.esprit.floorlight.trading.application.DebriefService;

/** Le coach de débriefing (EXT-03) : ce qui s'est passé, et les habitudes qui s'en dégagent. */
@RestController
@RequestMapping("/api/v1/portfolios")
@Tag(name = "Portefeuilles")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class DebriefController {

    private final DebriefService debriefs;

    public DebriefController(DebriefService debriefs) {
        this.debriefs = debriefs;
    }

    @GetMapping("/{portfolioId}/debrief")
    @Operation(
            operationId = "getPortfolioDebrief",
            summary = "Les dernières positions fermées expliquées, et les habitudes qu'on y lit (EXT-03)")
    public PortfolioDebriefResponse getPortfolioDebrief(
            @AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return PortfolioDebriefResponse.from(debriefs.debriefOf(UUID.fromString(jwt.getSubject()), portfolioId));
    }
}
