package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Clock;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.floorlight.admin.api.ArenaStatisticsContracts.ArenaStatisticsResponse;
import tn.esprit.floorlight.admin.api.StatisticsContracts.StatisticsResponse;
import tn.esprit.floorlight.admin.application.ArenaStatisticsService;
import tn.esprit.floorlight.admin.application.PlatformStatisticsService;
import tn.esprit.floorlight.admin.domain.ClientPopulation;

/**
 * Statistiques globales de la plateforme (ADM-11) : permission {@code statistics:read}, vérifiée
 * côté serveur. Jours UTC ; la période finit aujourd'hui.
 */
@RestController
@RequestMapping("/api/v1/admin/statistics")
@Tag(name = "Administration — statistiques")
@SecurityRequirement(name = "bearerAuth")
public class StatisticsController {

    private final PlatformStatisticsService service;
    private final ArenaStatisticsService arena;
    private final Clock clock;

    public StatisticsController(PlatformStatisticsService service, ArenaStatisticsService arena, Clock clock) {
        this.service = service;
        this.arena = arena;
        this.clock = clock;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('statistics:read')")
    @Operation(
            operationId = "getPlatformStatistics",
            summary = "Clients actifs, ordres, volumes, instruments, alertes, usage des modules, rendements")
    public StatisticsResponse getPlatformStatistics(
            @RequestParam(defaultValue = "30") int days,
            @RequestParam(defaultValue = "ALL") ClientPopulation population) {
        return StatisticsResponse.of(service.statistics(days, population), population, clock.instant());
    }

    @GetMapping("/arena")
    @PreAuthorize("hasAuthority('statistics:read')")
    @Operation(
            operationId = "getArenaStatistics",
            summary = "Concours (inscrits, participants qui tradent, scores finals), inscriptions et défis réussis")
    public ArenaStatisticsResponse getArenaStatistics(
            @RequestParam(defaultValue = "30") int days,
            @RequestParam(defaultValue = "ALL") ClientPopulation population) {
        return ArenaStatisticsResponse.of(arena.statistics(days, population), population, clock.instant());
    }
}
