package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.admin.api.SupervisionContracts.SupervisionResponse;
import tn.esprit.floorlight.admin.application.PlatformSupervisionService;

/** Supervision de la plateforme (ADM-12, NFR-05) : permission {@code supervision:read}, vérifiée côté serveur. */
@RestController
@RequestMapping("/api/v1/admin/supervision")
@Tag(name = "Administration — supervision")
@SecurityRequirement(name = "bearerAuth")
public class SupervisionController {

    private final PlatformSupervisionService service;

    public SupervisionController(PlatformSupervisionService service) {
        this.service = service;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('supervision:read')")
    @Operation(
            operationId = "getPlatformSupervision",
            summary = "Disponibilité, erreurs et latence des services ; sources de données ; base de données")
    public SupervisionResponse getPlatformSupervision() {
        return SupervisionResponse.of(service.supervision());
    }
}
