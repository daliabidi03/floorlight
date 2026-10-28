package tn.esprit.floorlight.audit.api;

import io.swagger.v3.oas.annotations.Hidden;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.audit.application.ExternalAuditService;
import tn.esprit.floorlight.audit.application.ExternalAuditService.ExternalAuditEvent;

/**
 * Réception des actions d'audit des autres services (ADR-007 D12). Route interne : réseau Docker
 * seulement, jamais routée par le gateway (ADR-002 D2) ; l'appelant présente le jeton de service.
 */
@RestController
@Hidden
public class InternalAuditController {

    static final String INTERNAL_CALLER_HEADER = "X-Internal-Token";

    private final ExternalAuditService externalAuditService;

    public InternalAuditController(ExternalAuditService externalAuditService) {
        this.externalAuditService = externalAuditService;
    }

    record ExternalAuditEventRequest(
            @NotNull UUID eventId,

            @NotBlank @Pattern(regexp = "^[a-z][a-z-]{1,39}$")
            String service,

            @NotNull Instant occurredAt,
            @NotNull UUID actorId,
            @NotNull @Size(max = 10) List<@NotBlank String> actorRoles,

            @NotBlank @Pattern(regexp = "^[A-Z][A-Z_]{2,59}$")
            String action,

            @NotBlank @Size(max = 60) String targetType,
            @NotBlank @Size(max = 120) String targetId,
            @NotNull @Size(max = 20) Map<String, @Size(max = 500) String> details) {}

    record ExternalAuditEventResponse(boolean isRecorded) {}

    @PostMapping("/internal/v1/audit-events")
    public ResponseEntity<ExternalAuditEventResponse> receive(
            @RequestHeader(name = INTERNAL_CALLER_HEADER, required = false) String presentedToken,
            @Valid @RequestBody ExternalAuditEventRequest request) {
        boolean isRecorded = externalAuditService.record(
                presentedToken,
                new ExternalAuditEvent(
                        request.eventId(),
                        request.service(),
                        request.occurredAt(),
                        request.actorId(),
                        request.actorRoles(),
                        request.action(),
                        request.targetType(),
                        request.targetId(),
                        request.details()));
        // 202 : inscrite ; 200 : déjà reçue (livraison au moins une fois), rien n'est refait
        return ResponseEntity.status(isRecorded ? HttpStatus.ACCEPTED : HttpStatus.OK)
                .body(new ExternalAuditEventResponse(isRecorded));
    }
}
