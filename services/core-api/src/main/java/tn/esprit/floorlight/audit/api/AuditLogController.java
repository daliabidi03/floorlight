package tn.esprit.floorlight.audit.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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
import tn.esprit.floorlight.shared.CsvDocument;
import tn.esprit.floorlight.shared.SortDirection;

/**
 * Journal d'audit pour l'administrateur (SEC-07, EXT-07) : consultation filtrée ({@code audit:read})
 * et vérification d'intégrité de la chaîne ({@code audit:verify}).
 */
@RestController
@RequestMapping("/api/v1/admin/audit-logs")
@Tag(name = "Administration — journal d'audit")
@SecurityRequirement(name = "bearerAuth")
public class AuditLogController {

    /** Nombre de lignes qui passent les filtres : plus que de lignes exportées si l'export est tronqué. */
    static final String TOTAL_COUNT_HEADER = "X-Total-Count";

    private final AuditLogService auditLogService;

    public AuditLogController(AuditLogService auditLogService) {
        this.auditLogService = auditLogService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('audit:read')")
    @Operation(
            operationId = "searchAuditLogs",
            summary = "Lignes du journal, de la plus récente à la plus ancienne (ou l'inverse), filtrées par action"
                    + " (une ou plusieurs), acteur, cible, période")
    public AuditLogPageResponse searchAuditLogs(
            @Parameter(description = "Recherche globale : action, acteur (pseudonyme), détails, cible, corrélation")
                    @RequestParam(required = false)
                    String query,
            @Parameter(description = "Actions (facultatif, répétable : action=A&action=B)")
                    @RequestParam(required = false)
                    List<AuditAction> action,
            @RequestParam(required = false) UUID actorId,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String targetId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @Parameter(description = "Sens du tri par date (les plus récentes d'abord par défaut)")
                    @RequestParam(defaultValue = "DESC")
                    SortDirection direction,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        AuditLogPage result = auditLogService.search(
                criteriaOf(query, action, actorId, targetType, targetId, from, to), direction, page, size);
        return new AuditLogPageResponse(itemsOf(result), result.page(), result.size(), result.totalCount());
    }

    @GetMapping(value = "/export", produces = CsvDocument.MEDIA_TYPE)
    @PreAuthorize("hasAuthority('audit:read')")
    @Operation(
            operationId = "exportAuditLogs",
            summary = "Exporter en CSV les lignes qui passent les filtres (10 000 au plus) ; l'export est"
                    + " lui-même inscrit au journal")
    public ResponseEntity<String> exportAuditLogs(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) List<AuditAction> action,
            @RequestParam(required = false) UUID actorId,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String targetId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(defaultValue = "DESC") SortDirection direction) {
        List<String> roles = jwt.getClaimAsStringList("roles");
        AuditLogPage result = auditLogService.export(
                UUID.fromString(jwt.getSubject()),
                roles == null ? Set.of() : Set.copyOf(roles),
                criteriaOf(query, action, actorId, targetType, targetId, from, to),
                direction);
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename("journal-d-audit-floorlight.csv")
                                .build()
                                .toString())
                .header(TOTAL_COUNT_HEADER, String.valueOf(result.totalCount()))
                .contentType(MediaType.parseMediaType(CsvDocument.MEDIA_TYPE))
                .body(AuditLogCsv.of(itemsOf(result)));
    }

    private AuditSearchCriteria criteriaOf(
            String query,
            List<AuditAction> actions,
            UUID actorId,
            String targetType,
            String targetId,
            Instant from,
            Instant to) {
        return new AuditSearchCriteria(
                actions == null
                        ? List.of()
                        : actions.stream().map(AuditAction::name).toList(),
                actorId,
                blankToNull(targetType),
                blankToNull(targetId),
                from,
                to,
                auditLogService.textSearchOf(query));
    }

    private static List<AuditLogEntryResponse> itemsOf(AuditLogPage result) {
        return result.entries().stream()
                .map(entry -> AuditLogEntryResponse.from(entry, result.displayNames()))
                .toList();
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
