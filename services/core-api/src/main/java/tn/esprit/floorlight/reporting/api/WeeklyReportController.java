package tn.esprit.floorlight.reporting.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.reporting.application.WeeklyReportService;
import tn.esprit.floorlight.reporting.application.WeeklyReportService.RenderedReport;
import tn.esprit.floorlight.reporting.domain.WeeklyReport;

/** Les rapports hebdomadaires de l'utilisateur connecté (EXT-12). */
@RestController
@RequestMapping("/api/v1")
@Tag(name = "Portefeuilles")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class WeeklyReportController {

    private final WeeklyReportService reports;

    public WeeklyReportController(WeeklyReportService reports) {
        this.reports = reports;
    }

    @GetMapping("/weekly-reports")
    @Operation(operationId = "listWeeklyReports", summary = "Mes rapports hebdomadaires, du plus récent au plus ancien")
    public List<WeeklyReportResponse> listWeeklyReports(@AuthenticationPrincipal Jwt jwt) {
        return reports.reportsOf(ownerOf(jwt)).stream()
                .map(WeeklyReportResponse::from)
                .toList();
    }

    @PostMapping("/portfolios/{portfolioId}/weekly-report")
    @Operation(
            operationId = "produceWeeklyReport",
            summary = "Le rapport de la dernière semaine complète, produit s'il n'existe pas encore")
    public WeeklyReportResponse produceWeeklyReport(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID portfolioId) {
        return WeeklyReportResponse.from(reports.lastWeekOf(ownerOf(jwt), portfolioId));
    }

    @GetMapping(value = "/weekly-reports/{reportId}/report.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(
            operationId = "getWeeklyReportPdf",
            summary = "Le PDF d'un de mes rapports hebdomadaires",
            responses =
                    @ApiResponse(
                            responseCode = "200",
                            description = "Le rapport",
                            content =
                                    @Content(
                                            mediaType = MediaType.APPLICATION_PDF_VALUE,
                                            schema = @Schema(type = "string", format = "binary"))))
    public ResponseEntity<byte[]> getWeeklyReportPdf(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID reportId) {
        RenderedReport rendered = reports.pdfOf(ownerOf(jwt), reportId);
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"rapport-" + rendered.report().firstDay() + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(rendered.pdf());
    }

    private static UUID ownerOf(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }

    /** Un rapport rangé dans « Mes analyses ». */
    public record WeeklyReportResponse(
            UUID id, UUID portfolioId, String portfolioName, LocalDate firstDay, LocalDate lastDay, Instant createdAt) {

        static WeeklyReportResponse from(WeeklyReport report) {
            return new WeeklyReportResponse(
                    report.id(),
                    report.portfolioId(),
                    report.portfolioName(),
                    report.firstDay(),
                    report.lastDay(),
                    report.createdAt());
        }
    }
}
