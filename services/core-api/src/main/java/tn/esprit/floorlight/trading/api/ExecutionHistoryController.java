package tn.esprit.floorlight.trading.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.trading.api.ExecutionHistoryContracts.ExecutionHistoryPageResponse;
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

    private final ExecutionHistoryService history;

    public ExecutionHistoryController(ExecutionHistoryService history) {
        this.history = history;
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
        HistoryCriteria criteria = new HistoryCriteria(
                UUID.fromString(jwt.getSubject()),
                Optional.ofNullable(portfolioId),
                Optional.ofNullable(from),
                Optional.ofNullable(to),
                Optional.ofNullable(symbol),
                Optional.ofNullable(side),
                Optional.ofNullable(orderType));
        return ExecutionHistoryPageResponse.from(
                history.search(criteria, new HistorySort(sort, isAscending), page, size), page, size);
    }
}
