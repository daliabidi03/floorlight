package tn.esprit.salledemarche.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.salledemarche.admin.application.ServiceHealthService;
import tn.esprit.salledemarche.admin.domain.ServiceHealth;

/** {@code GET /api/v1/health} : utilisé par le gateway, Docker et l'écran Supervision (ADM-12). */
@RestController
@Tag(name = "Santé")
public class ServiceHealthController {

    private final ServiceHealthService serviceHealthService;

    public ServiceHealthController(ServiceHealthService serviceHealthService) {
        this.serviceHealthService = serviceHealthService;
    }

    @GetMapping("/api/v1/health")
    @Operation(
            operationId = "getCoreApiHealth",
            summary = "État du service et de ses dépendances",
            responses = {
                @ApiResponse(responseCode = "200", description = "Service opérationnel"),
                @ApiResponse(
                        responseCode = "503",
                        description = "Une dépendance ne répond pas",
                        content = @Content(schema = @Schema(implementation = ServiceHealthResponse.class)))
            })
    public ResponseEntity<ServiceHealthResponse> getHealth() {
        ServiceHealth health = serviceHealthService.currentHealth();
        HttpStatus status = health.isUp() ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE;
        return ResponseEntity.status(status).body(ServiceHealthResponse.from(health));
    }
}
