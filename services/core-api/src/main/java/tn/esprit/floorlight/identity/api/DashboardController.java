package tn.esprit.floorlight.identity.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.identity.api.DashboardContracts.DashboardResponse;
import tn.esprit.floorlight.identity.api.DashboardContracts.ReplaceDashboardRequest;
import tn.esprit.floorlight.identity.application.DashboardService;
import tn.esprit.floorlight.identity.domain.Role;

/**
 * Tableau de bord de l'utilisateur connecté (UI-02) : rôles et permissions viennent du jeton
 * d'accès signé, jamais du navigateur.
 */
@RestController
@RequestMapping("/api/v1/me/dashboard")
@Tag(name = "Profil")
@SecurityRequirement(name = "bearerAuth")
public class DashboardController {

    private final DashboardService dashboards;

    public DashboardController(DashboardService dashboards) {
        this.dashboards = dashboards;
    }

    @GetMapping
    @Operation(
            operationId = "getMyDashboard",
            summary = "Mon tableau de bord : widgets dans l'ordre, disposition par défaut du rôle sinon (UI-02)")
    public DashboardResponse getMyDashboard(@AuthenticationPrincipal Jwt jwt) {
        return DashboardResponse.from(dashboards.dashboardOf(CurrentUser.idOf(jwt), rolesOf(jwt), permissionsOf(jwt)));
    }

    @PutMapping
    @Operation(operationId = "replaceMyDashboard", summary = "Enregistrer mes widgets et leur ordre")
    public DashboardResponse replaceMyDashboard(
            @AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ReplaceDashboardRequest request) {
        return DashboardResponse.from(dashboards.replace(CurrentUser.idOf(jwt), permissionsOf(jwt), request.widgets()));
    }

    @DeleteMapping
    @Operation(operationId = "resetMyDashboard", summary = "Revenir à la disposition par défaut de mon rôle")
    public DashboardResponse resetMyDashboard(@AuthenticationPrincipal Jwt jwt) {
        return DashboardResponse.from(dashboards.reset(CurrentUser.idOf(jwt), rolesOf(jwt), permissionsOf(jwt)));
    }

    private static List<Role> rolesOf(Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        return roles == null
                ? List.of()
                : Arrays.stream(Role.values())
                        .filter(role -> roles.contains(role.name()))
                        .toList();
    }

    private static Set<String> permissionsOf(Jwt jwt) {
        List<String> permissions = jwt.getClaimAsStringList("permissions");
        return permissions == null ? Set.of() : Set.copyOf(permissions);
    }
}
