package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Clock;
import java.util.UUID;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.admin.api.ClientPerformanceContracts.ClientOverviewResponse;
import tn.esprit.floorlight.admin.api.ClientPerformanceContracts.ClientPerformanceDetailResponse;
import tn.esprit.floorlight.admin.api.ClientPerformanceContracts.ClientPerformancePageResponse;
import tn.esprit.floorlight.admin.api.ClientPerformanceContracts.ClientPerformanceResponse;
import tn.esprit.floorlight.admin.api.ClientPerformanceContracts.ClientPortfolioResponse;
import tn.esprit.floorlight.admin.application.ClientPerformanceService;
import tn.esprit.floorlight.admin.domain.ClientPerformance;
import tn.esprit.floorlight.admin.domain.ClientPerformancePage;
import tn.esprit.floorlight.admin.domain.ClientPerformanceSort;
import tn.esprit.floorlight.admin.domain.ClientPopulation;

/**
 * Les clients et leurs performances (ADM-09), pour la console d'administration : permission
 * {@code statistics:read}, vérifiée côté serveur. Chaque lecture valorise les portefeuilles au cours
 * du moment.
 */
@RestController
@RequestMapping("/api/v1/admin/client-performances")
@Tag(name = "Administration — statistiques")
@SecurityRequirement(name = "bearerAuth")
public class ClientPerformanceController {

    private static final String DEFAULT_PAGE_SIZE = "20";

    private final ClientPerformanceService service;
    private final Clock clock;

    public ClientPerformanceController(ClientPerformanceService service, Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('statistics:read')")
    @Operation(
            operationId = "listClientPerformances",
            summary = "Les clients et leurs performances, triés et filtrés (vrais clients, démonstration, tous)")
    public ClientPerformancePageResponse listClientPerformances(
            @RequestParam(defaultValue = "ALL") ClientPopulation population,
            @RequestParam(required = false) String query,
            @RequestParam(defaultValue = "RETURN_DESC") ClientPerformanceSort sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = DEFAULT_PAGE_SIZE) int size) {
        ClientPerformancePage result = service.page(population, query, sort, page, size);
        return new ClientPerformancePageResponse(
                result.items().stream().map(ClientPerformanceResponse::of).toList(),
                result.page(),
                result.size(),
                result.totalCount(),
                ClientOverviewResponse.of(result.overview()),
                clock.instant());
    }

    @GetMapping("/{clientId}")
    @PreAuthorize("hasAuthority('statistics:read')")
    @Operation(operationId = "getClientPerformance", summary = "Un client et chacun de ses portefeuilles")
    public ClientPerformanceDetailResponse getClientPerformance(@PathVariable UUID clientId) {
        ClientPerformance client = service.client(clientId);
        return new ClientPerformanceDetailResponse(
                ClientPerformanceResponse.of(client),
                client.portfolios().stream().map(ClientPortfolioResponse::of).toList(),
                clock.instant());
    }
}
