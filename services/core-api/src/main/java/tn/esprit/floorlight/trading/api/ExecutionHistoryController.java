package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.util.Optional;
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
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.CsvDocument;
import tn.esprit.floorlight.trading.api.ExecutionHistoryContracts.ExecutionHistoryPageResponse;
import tn.esprit.floorlight.trading.application.ExecutionExportService;
import tn.esprit.floorlight.trading.application.ExecutionExportService.ExportFile;
import tn.esprit.floorlight.trading.application.ExecutionHistoryService;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistoryCriteria;
import tn.esprit.floorlight.trading.domain.ExecutionHistory.HistorySort;
import tn.esprit.floorlight.trading.domain.HistorySortField;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderType;

@RestController
@RequestMapping("/api/v1/executions")
@Tag(name = "Ordres")
@SecurityRequirement(name = "bearerAuth")
@PreAuthorize("hasAuthority('portfolio:manage')")
public class ExecutionHistoryController {

    /** Nombre de lignes exportées, et nombre trouvé : l'écran prévient quand l'export est coupé. */
    static final String EXPORTED_HEADER = "X-Export-Lines";

    static final String TOTAL_HEADER = "X-Export-Total";

    private final ExecutionHistoryService history;
    private final ExecutionExportService export;

    public ExecutionHistoryController(ExecutionHistoryService history, ExecutionExportService export) {
        this.history = history;
        this.export = export;
    }

    @GetMapping(value = "/export", produces = CsvDocument.MEDIA_TYPE)
    @Operation(
            operationId = "exportExecutions",
            summary = "Historique détaillé en CSV pour Excel en français : mêmes filtres et même tri que la page,"
                    + " dates dans le fuseau donné, une ligne de totaux par devise (EXT-147)")
    public ResponseEntity<String> exportExecutions(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) UUID portfolioId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false) @Pattern(regexp = "^[A-Z0-9.\\-]{1,20}$") String symbol,
            @RequestParam(required = false) OrderSide side,
            @RequestParam(required = false) OrderType orderType,
            @RequestParam(defaultValue = "EXECUTED_AT") HistorySortField sort,
            @RequestParam(defaultValue = "false") boolean isAscending,
            @Parameter(description = "Fuseau IANA de l'utilisateur, par exemple Europe/Paris")
                    @RequestParam(defaultValue = "UTC")
                    @Pattern(regexp = "^[A-Za-z_]+(/[A-Za-z0-9_+\\-]+){0,2}$")
                    String timeZone) {
        ExportFile file = export.export(
                criteria(jwt, portfolioId, from, to, symbol, side, orderType),
                new HistorySort(sort, isAscending),
                zoneOf(timeZone));
        return csv("historique-detaille-floorlight.csv", file.csv())
                .header(EXPORTED_HEADER, String.valueOf(file.exported()))
                .header(TOTAL_HEADER, String.valueOf(file.total()))
                .body(file.csv());
    }

    @GetMapping(value = "/export/dictionary", produces = CsvDocument.MEDIA_TYPE)
    @Operation(
            operationId = "exportExecutionsDictionary",
            summary = "Dictionnaire des colonnes de l'historique détaillé, en CSV (EXT-147)")
    public ResponseEntity<String> exportExecutionsDictionary() {
        String dictionary = export.dictionary();
        return csv("dictionnaire-historique-floorlight.csv", dictionary).body(dictionary);
    }

    private static ResponseEntity.BodyBuilder csv(String filename, String body) {
        return ResponseEntity.ok()
                .header(
                        HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment()
                                .filename(filename)
                                .build()
                                .toString())
                .header(HttpHeaders.ACCESS_CONTROL_EXPOSE_HEADERS, EXPORTED_HEADER + ", " + TOTAL_HEADER)
                .contentType(MediaType.parseMediaType(CsvDocument.MEDIA_TYPE));
    }

    private static ZoneId zoneOf(String timeZone) {
        try {
            return ZoneId.of(timeZone);
        } catch (DateTimeException unknown) {
            throw new BusinessException(
                    Kind.INVALID_REQUEST, "TIME_ZONE_UNKNOWN", "Fuseau horaire inconnu : " + timeZone + ".");
        }
    }

    private static HistoryCriteria criteria(
            Jwt jwt, UUID portfolioId, Instant from, Instant to, String symbol, OrderSide side, OrderType orderType) {
        return new HistoryCriteria(
                UUID.fromString(jwt.getSubject()),
                Optional.ofNullable(portfolioId),
                Optional.ofNullable(from),
                Optional.ofNullable(to),
                Optional.ofNullable(symbol),
                Optional.ofNullable(side),
                Optional.ofNullable(orderType));
    }

    @GetMapping
    @Operation(
            operationId = "listExecutions",
            summary = "Historique des transactions : exécutions filtrées par portefeuille, période, instrument, sens et"
                    + " type d'ordre, triées, par pages (TRD-05)")
    public ExecutionHistoryPageResponse listExecutions(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(required = false) UUID portfolioId,
            @Parameter(description = "Inclus")
                    @RequestParam(required = false)
                    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
                    Instant from,
            @Parameter(description = "Exclu")
                    @RequestParam(required = false)
                    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
                    Instant to,
            @RequestParam(required = false) @Pattern(regexp = "^[A-Z0-9.\\-]{1,20}$") String symbol,
            @RequestParam(required = false) OrderSide side,
            @RequestParam(required = false) OrderType orderType,
            @RequestParam(defaultValue = "EXECUTED_AT") HistorySortField sort,
            @Parameter(description = "Vrai : du plus petit au plus grand") @RequestParam(defaultValue = "false")
                    boolean isAscending,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(ExecutionHistoryService.MAX_PAGE_SIZE) int size) {
        HistoryCriteria criteria = criteria(jwt, portfolioId, from, to, symbol, side, orderType);
        return ExecutionHistoryPageResponse.from(
                history.search(criteria, new HistorySort(sort, isAscending), page, size), page, size);
    }
}
