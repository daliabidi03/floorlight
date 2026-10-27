package tn.esprit.floorlight.audit.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.audit.api.AuditLogContracts.AuditActionResponse;
import tn.esprit.floorlight.audit.api.AuditLogContracts.AuditLogEntryResponse;
import tn.esprit.floorlight.audit.api.AuditLogContracts.AuditLogPageResponse;
import tn.esprit.floorlight.audit.api.AuditLogContracts.AuditVerificationResponse;
import tn.esprit.floorlight.audit.application.AuditLogService;
import tn.esprit.floorlight.audit.application.AuditLogService.AuditLogPage;
import tn.esprit.floorlight.audit.application.AuditLogService.Verification;
import tn.esprit.floorlight.audit.domain.AuditSearchCriteria;
import tn.esprit.floorlight.shared.AuditAction;

/**
 * Journal d'audit pour l'administrateur (SEC-07, EXT-07) : consultation filtrée ({@code audit:read})
 * et vérification d'intégrité de la chaîne ({@code audit:verify}).
 */
@RestController
@RequestMapping("/api/v1/admin/audit-logs")
@Tag(name = "Administration — journal d'audit")
@SecurityRequirement(name = "bearerAuth")
public class AuditLogController {

    private final AuditLogService auditLogService;

    public AuditLogController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('audit:read')")
    @Operation(
            operationId = "searchAuditLogs",
            summary =
                    "Lignes du journal, de la plus récente à la plus ancienne, filtrées par action, acteur, cible, période")
    public AuditLogPageResponse searchAuditLogs(
            @RequestParam(required = false) AuditAction action,
            @RequestParam(required = false) UUID actorId,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String targetId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        AuditSearchCriteria criteria = new AuditSearchCriteria(
                action == null ? null : action.name(),
                actorId,
                blankToNull(targetType),
                blankToNull(targetId),
                from,
                to);
        AuditLogPage result = auditLogService.search(criteria, page, size);
        List<AuditLogEntryResponse> items = result.entries().stream()
                .map(entry -> AuditLogEntryResponse.from(entry, result.displayNames()))
                .toList();
        return new AuditLogPageResponse(items, result.page(), result.size(), result.totalCount());
    }

    private static String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    @GetMapping("/actions")
    @PreAuthorize("hasAuthority('audit:read')")
    @Operation(operationId = "listAuditActions", summary = "Actions journalisées et leur libellé, pour le filtre")
    public List<AuditActionResponse> listAuditActions() {
        return Arrays.stream(AuditAction.values())
                .map(action -> new AuditActionResponse(action.name(), action.label()))
                .toList();
    }

    @PostMapping("/verification")
    @PreAuthorize("hasAuthority('audit:verify')")
    @Operation(
            operationId = "verifyAuditLog",
            summary = "Recalculer toute la chaîne et signaler la première ligne modifiée, supprimée ou insérée")
    public AuditVerificationResponse verifyAuditLog(@AuthenticationPrincipal Jwt jwt) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        Verification verification =
                auditLogService.verify(UUID.fromString(jwt.getSubject()), roles == null ? Set.of() : Set.copyOf(roles));
        return AuditVerificationResponse.from(verification.result(), verification.verifiedAt());
    }
}
