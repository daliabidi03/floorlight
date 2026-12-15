package tn.esprit.floorlight.commandcenter.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.commandcenter.application.CommandCenterService;
import tn.esprit.floorlight.commandcenter.application.CommandCenterViewer;
import tn.esprit.floorlight.commandcenter.domain.RelayedReadings.UserToken;

/**
 * Le Command Center en une lecture (EXT-243, B.7, ADR-110 B7) : pour tout compte connecté ; chaque
 * zone n'apparaît que si son rôle la lit déjà ailleurs (permissions du jeton, et droits de chaque
 * service). Un cache de 15 secondes par utilisateur et par portefeuille affiché.
 */
@RestController
@RequestMapping("/api/v1/dashboard")
@Tag(name = "Command Center")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("isAuthenticated()")
public class CommandCenterController {

    private final CommandCenterService commandCenter;

    public CommandCenterController(CommandCenterService commandCenter) {
        this.commandCenter = commandCenter;
    }

    @GetMapping("/command-center")
    @Operation(
            operationId = "getCommandCenter",
            summary = "Le tableau de bord d'un coup d'œil : pouls des marchés, position, Radar, prochaine étape,"
                    + " espace d'intelligence")
    public CommandCenterResponse getCommandCenter(
            @AuthenticationPrincipal Jwt jwt,
            @Parameter(description = "Le portefeuille affiché ; sinon le plus ancien") @RequestParam(required = false)
                    UUID portfolioId) {
        return CommandCenterResponse.from(commandCenter.read(viewerOf(jwt), Optional.ofNullable(portfolioId)));
    }

    private static CommandCenterViewer viewerOf(Jwt jwt) {
        return new CommandCenterViewer(
                UUID.fromString(jwt.getSubject()),
                claim(jwt, "roles"),
                claim(jwt, "permissions"),
                new UserToken(jwt.getTokenValue()));
    }

    private static Set<String> claim(Jwt jwt, String name) {
        List<String> values = jwt.getClaimAsStringList(name);
        return values == null ? Set.of() : Set.copyOf(values);
    }
}
